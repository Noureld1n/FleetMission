package com.fleetcontrol.backend.service;

import com.fleetcontrol.backend.dto.response.AlertResponse;
import com.fleetcontrol.backend.exception.ApiException;
import com.fleetcontrol.backend.model.TelemetryVehicle;
import com.fleetcontrol.backend.repository.DomainRepository;
import com.fleetcontrol.backend.repository.TelemetryRepository;
import com.fleetcontrol.backend.repository.TelemetryLiveRepository;
import com.fleetcontrol.backend.security.TenantIdentity;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;

import java.util.Optional;
import java.util.UUID;

@Service
public class VehicleStatusService {
    private static final Logger log=LoggerFactory.getLogger(VehicleStatusService.class);
    private final TelemetryRepository telemetry;
    private final TelemetryLiveRepository live;
    private final DomainRepository domain;
    private final TenantTransaction transactions;
    private final ReactiveStringRedisTemplate redis;

    public VehicleStatusService(TelemetryRepository telemetry,TelemetryLiveRepository live,
            DomainRepository domain,TenantTransaction transactions,ReactiveStringRedisTemplate redis) {
        this.telemetry=telemetry;
        this.live=live;
        this.domain=domain;
        this.transactions=transactions;
        this.redis=redis;
    }

    public Mono<Void> restoreActive(UUID vehicleId) {
        return DomainSupport.identity().flatMap(identity->{
            // A vehicle that never reported can still be faulted by an outage, so its telemetry is optional.
            Mono<Restored> restored=transactions.inTenantTransaction(()->domain.vehicle(vehicleId)
                    .switchIfEmpty(Mono.error(new ApiException(HttpStatus.NOT_FOUND,"VEHICLE_NOT_FOUND","Vehicle was not found.")))
                    .flatMap(vehicle->telemetry.restoreVehicleActive(identity.tenantId(),vehicleId))
                    .then(domain.resolveVehicleAlert(vehicleId,"district_outage").map(Optional::of).defaultIfEmpty(Optional.empty()))
                    .flatMap(alert->telemetry.latest(identity.tenantId(),vehicleId).map(Optional::of).defaultIfEmpty(Optional.empty())
                            .map(latest->new Restored(latest,alert))));
            return restored.flatMap(result->Mono.justOrEmpty(result.latest()).flatMap(latest->live.restoreActive(identity,latest))
                    .then(Mono.justOrEmpty(result.alert()).flatMap(alert->announce(identity,alert))).then());
        });
    }

    private Mono<Long> announce(TenantIdentity identity,AlertResponse alert) {
        return redis.convertAndSend(TelemetryLiveRepository.alertChannel(identity.tenantId()),domain.writeJson(alert))
                .onErrorResume(error->{log.error("Vehicle restored but its resolved alert was not published; alertId={}",alert.id(),error);return Mono.just(0L);});
    }

    private record Restored(Optional<TelemetryVehicle> latest,Optional<AlertResponse> alert) {}
}
