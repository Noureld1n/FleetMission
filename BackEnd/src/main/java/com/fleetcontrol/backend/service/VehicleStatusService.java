package com.fleetcontrol.backend.service;

import com.fleetcontrol.backend.exception.ApiException;
import com.fleetcontrol.backend.repository.DomainRepository;
import com.fleetcontrol.backend.repository.TelemetryRepository;
import com.fleetcontrol.backend.repository.TelemetryLiveRepository;
import com.fleetcontrol.backend.security.TenantIdentity;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;

import java.util.UUID;

@Service
public class VehicleStatusService {
    private final TelemetryRepository telemetry;
    private final TelemetryLiveRepository live;
    private final DomainRepository domain;
    private final TenantTransaction transactions;

    public VehicleStatusService(TelemetryRepository telemetry,TelemetryLiveRepository live,
            DomainRepository domain,TenantTransaction transactions) {
        this.telemetry=telemetry;
        this.live=live;
        this.domain=domain;
        this.transactions=transactions;
    }

    public Mono<Void> restoreActive(UUID vehicleId) {
        return DomainSupport.identity().flatMap(identity->{
            Mono<com.fleetcontrol.backend.model.TelemetryVehicle> restored=transactions.inTenantTransaction(
                    ()->telemetry.latest(identity.tenantId(),vehicleId)
                            .switchIfEmpty(Mono.error(new ApiException(HttpStatus.NOT_FOUND,
                                    "VEHICLE_NOT_FOUND","Vehicle was not found.")))
                            .flatMap(latest->telemetry.restoreVehicleActive(identity.tenantId(),vehicleId)
                                    .then(domain.resolveVehicleAlert(vehicleId,"district_outage"))
                                    .thenReturn(latest)));
            return restored.flatMap(latest->live.restoreActive(identity,latest).then());
        });
    }
}
