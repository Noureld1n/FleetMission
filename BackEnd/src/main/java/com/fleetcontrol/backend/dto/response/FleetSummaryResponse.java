package com.fleetcontrol.backend.dto.response;

public record FleetSummaryResponse(long total, long idle, long active, long charging, long offline,
                                   long fault) {}
