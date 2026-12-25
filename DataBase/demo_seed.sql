-- Local-only Fleet Mission Control demo data.
-- Run as a PostgreSQL superuser in the fleetmission database after Flyway has
-- applied every migration. Re-running resets these demo users and sample rows.
-- Password for all five demo accounts: Fmc-Local-7Qv!m3R#p9Zx

BEGIN;

INSERT INTO public.tenants (name, slug)
VALUES ('Fleet Demo North', 'fleet-demo-north'),
       ('Fleet Demo South', 'fleet-demo-south')
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;

-- Shared password is BCrypt-hashed at work factor 12 by pgcrypto.
INSERT INTO public.users (tenant_id, email, password_hash, display_name, role)
SELECT t.id, seed.email,
       public.crypt(seed.password, public.gen_salt('bf', 12)),
       seed.display_name, seed.role
FROM (VALUES
    ('fleet-demo-north', 'operator@fleet.local',      'Fmc-Local-7Qv!m3R#p9Zx', 'Noor Hassan',       'operator'),
    ('fleet-demo-north', 'ops.lead@fleet.local',      'Fmc-Local-7Qv!m3R#p9Zx', 'Mariam Adel',       'operator'),
    ('fleet-demo-north', 'viewer@fleet.local',        'Fmc-Local-7Qv!m3R#p9Zx', 'Omar Samir',        'viewer'),
    ('fleet-demo-south', 'south.operator@fleet.local','Fmc-Local-7Qv!m3R#p9Zx', 'Salma Youssef',     'operator'),
    ('fleet-demo-south', 'south.viewer@fleet.local',  'Fmc-Local-7Qv!m3R#p9Zx', 'Karim Nabil',       'viewer')
) AS seed(tenant_slug, email, password, display_name, role)
JOIN public.tenants AS t ON t.slug = seed.tenant_slug
ON CONFLICT (email) DO UPDATE
SET tenant_id = EXCLUDED.tenant_id,
    password_hash = EXCLUDED.password_hash,
    display_name = EXCLUDED.display_name,
    role = EXCLUDED.role,
    disabled_at = NULL;

INSERT INTO public.districts (tenant_id, name, boundary)
SELECT t.id, seed.name, public.ST_GeogFromText(seed.boundary_wkt)
FROM (VALUES
    ('fleet-demo-north', 'Maadi',       'SRID=4326;POLYGON((31.220 29.940,31.300 29.940,31.300 29.990,31.220 29.990,31.220 29.940))'),
    ('fleet-demo-north', 'Downtown',    'SRID=4326;POLYGON((31.205 30.025,31.265 30.025,31.265 30.075,31.205 30.075,31.205 30.025))'),
    ('fleet-demo-north', 'New Cairo',   'SRID=4326;POLYGON((31.425 30.005,31.495 30.005,31.495 30.065,31.425 30.065,31.425 30.005))'),
    ('fleet-demo-south', 'Alexandria Corniche', 'SRID=4326;POLYGON((29.865 31.180,29.930 31.180,29.930 31.235,29.865 31.235,29.865 31.180))'),
    ('fleet-demo-south', 'Stanley',     'SRID=4326;POLYGON((29.935 31.200,30.005 31.200,30.005 31.255,29.935 31.255,29.935 31.200))'),
    ('fleet-demo-south', 'Smouha',      'SRID=4326;POLYGON((29.915 31.180,29.980 31.180,29.980 31.235,29.915 31.235,29.915 31.180))'),
    ('fleet-demo-north', 'Heliopolis', 'SRID=4326;POLYGON((31.305 30.085,31.355 30.085,31.355 30.125,31.305 30.125,31.305 30.085))'),
    ('fleet-demo-north', 'Nasr City', 'SRID=4326;POLYGON((31.320 30.035,31.385 30.035,31.385 30.075,31.320 30.075,31.320 30.035))'),
    ('fleet-demo-north', 'Shubra', 'SRID=4326;POLYGON((31.225 30.085,31.275 30.085,31.275 30.125,31.225 30.125,31.225 30.085))'),
    ('fleet-demo-north', 'Mokattam', 'SRID=4326;POLYGON((31.275 29.998,31.330 29.998,31.330 30.028,31.275 30.028,31.275 29.998))'),
    ('fleet-demo-north', 'Haram', 'SRID=4326;POLYGON((31.115 29.970,31.185 29.970,31.185 30.015,31.115 30.015,31.115 29.970))'),
    ('fleet-demo-north', '6th of October', 'SRID=4326;POLYGON((30.900 29.940,30.985 29.940,30.985 30.000,30.900 30.000,30.900 29.940))'),
    ('fleet-demo-south', 'Sidi Bishr', 'SRID=4326;POLYGON((29.955 31.258,30.005 31.258,30.005 31.290,29.955 31.290,29.955 31.258))'),
    ('fleet-demo-south', 'Montaza', 'SRID=4326;POLYGON((30.010 31.262,30.065 31.262,30.065 31.302,30.010 31.302,30.010 31.262))'),
    ('fleet-demo-south', 'Agami', 'SRID=4326;POLYGON((29.735 31.090,29.805 31.090,29.805 31.140,29.735 31.140,29.735 31.090))'),
    ('fleet-demo-south', 'Amreya', 'SRID=4326;POLYGON((29.775 31.000,29.845 31.000,29.845 31.050,29.775 31.050,29.775 31.000))'),
    ('fleet-demo-north', 'Port Said', 'SRID=4326;POLYGON((32.245 31.220,32.335 31.220,32.335 31.290,32.245 31.290,32.245 31.220))'),
    ('fleet-demo-north', 'Mansoura', 'SRID=4326;POLYGON((31.335 31.005,31.425 31.005,31.425 31.075,31.335 31.075,31.335 31.005))'),
    ('fleet-demo-north', 'Arish', 'SRID=4326;POLYGON((33.755 31.090,33.845 31.090,33.845 31.160,33.755 31.160,33.755 31.090))'),
    ('fleet-demo-north', 'Sharm El Sheikh', 'SRID=4326;POLYGON((34.275 27.885,34.365 27.885,34.365 27.955,34.275 27.955,34.275 27.885))'),
    ('fleet-demo-north', 'Hurghada', 'SRID=4326;POLYGON((33.765 27.195,33.855 27.195,33.855 27.265,33.765 27.265,33.765 27.195))'),
    ('fleet-demo-north', 'Assiut', 'SRID=4326;POLYGON((31.135 27.145,31.225 27.145,31.225 27.215,31.135 27.215,31.135 27.145))'),
    ('fleet-demo-north', 'Luxor', 'SRID=4326;POLYGON((32.600 25.660,32.690 25.660,32.690 25.730,32.600 25.730,32.600 25.660))'),
    ('fleet-demo-north', 'Aswan', 'SRID=4326;POLYGON((32.865 24.045,32.955 24.045,32.955 24.115,32.865 24.115,32.865 24.045))'),
    ('fleet-demo-north', 'Marsa Matrouh', 'SRID=4326;POLYGON((27.190 31.305,27.280 31.305,27.280 31.375,27.190 31.375,27.190 31.305))'),
    ('fleet-demo-north', 'Dakhla', 'SRID=4326;POLYGON((28.935 25.460,29.025 25.460,29.025 25.530,28.935 25.530,28.935 25.460))'),
    ('fleet-demo-south', 'Siwa', 'SRID=4326;POLYGON((25.475 29.168,25.565 29.168,25.565 29.238,25.475 29.238,25.475 29.168))'),
    ('fleet-demo-south', 'Tanta', 'SRID=4326;POLYGON((30.955 30.752,31.045 30.752,31.045 30.822,30.955 30.822,30.955 30.752))'),
    ('fleet-demo-south', 'Suez', 'SRID=4326;POLYGON((32.485 29.940,32.575 29.940,32.575 30.010,32.485 30.010,32.485 29.940))'),
    ('fleet-demo-south', 'Dahab', 'SRID=4326;POLYGON((34.450 28.470,34.540 28.470,34.540 28.540,34.450 28.540,34.450 28.470))'),
    ('fleet-demo-south', 'Minya', 'SRID=4326;POLYGON((30.705 28.065,30.795 28.065,30.795 28.135,30.705 28.135,30.705 28.065))'),
    ('fleet-demo-south', 'Sohag', 'SRID=4326;POLYGON((31.645 26.522,31.735 26.522,31.735 26.592,31.645 26.592,31.645 26.522))'),
    ('fleet-demo-south', 'Qena', 'SRID=4326;POLYGON((32.675 26.125,32.765 26.125,32.765 26.195,32.675 26.195,32.675 26.125))'),
    ('fleet-demo-south', 'Kharga', 'SRID=4326;POLYGON((30.505 25.405,30.595 25.405,30.595 25.475,30.505 25.475,30.505 25.405))'),
    ('fleet-demo-south', 'Marsa Alam', 'SRID=4326;POLYGON((34.835 25.035,34.925 25.035,34.925 25.105,34.835 25.105,34.835 25.035))'),
    ('fleet-demo-south', 'Abu Simbel', 'SRID=4326;POLYGON((31.570 22.310,31.660 22.310,31.660 22.380,31.570 22.380,31.570 22.310))')
) AS seed(tenant_slug, name, boundary_wkt)
JOIN public.tenants AS t ON t.slug = seed.tenant_slug
ON CONFLICT (tenant_id, name) DO UPDATE
SET boundary = EXCLUDED.boundary;

-- One row per demo vehicle; the vehicles and their telemetry below both read it.
CREATE TEMP TABLE demo_vehicle_seed ON COMMIT DROP AS
SELECT * FROM (VALUES
    ('fleet-demo-north', 'FMC-DEMO-N-DR-001', 'drone',     'Maadi',       'active',   78, 29.965, 31.260, 1),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-014', 'scooter',   'Maadi',       'charging', 18, 29.970, 31.270, 2),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-008', 'drone',     'Downtown',    'active',   64, 30.050, 31.235, 3),
    ('fleet-demo-north', 'FMC-DEMO-N-EV-003', 'ev_charger','New Cairo',   'idle',     92, 30.035, 31.460, 4),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-021', 'scooter',   'Downtown',    'fault',    46, 30.045, 31.245, 5),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-011', 'drone',     'New Cairo',   'offline',  31, 30.045, 31.470, 6),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-002', 'drone',     'Alexandria Corniche', 'active',   83, 31.205, 29.900, 7),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-006', 'scooter',   'Stanley',     'charging', 21, 31.225, 29.965, 8),
    ('fleet-demo-south', 'FMC-DEMO-S-EV-001', 'ev_charger','Smouha',      'idle',     96, 31.210, 29.945, 9),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-009', 'drone',     'Stanley',     'offline',  27, 31.230, 29.975, 10),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-015', 'drone', 'Heliopolis', 'active', 88, 30.112, 31.320, 11),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-031', 'scooter', 'Heliopolis', 'active', 57, 30.098, 31.340, 12),
    ('fleet-demo-north', 'FMC-DEMO-N-EV-007', 'ev_charger', 'Heliopolis', 'idle', 100, 30.095, 31.318, 13),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-016', 'drone', 'Nasr City', 'active', 71, 30.062, 31.338, 14),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-032', 'scooter', 'Nasr City', 'charging', 34, 30.050, 31.365, 15),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-033', 'scooter', 'Nasr City', 'active', 49, 30.046, 31.336, 16),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-017', 'drone', 'Shubra', 'offline', 22, 30.110, 31.262, 17),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-034', 'scooter', 'Shubra', 'active', 66, 30.098, 31.255, 18),
    ('fleet-demo-north', 'FMC-DEMO-N-EV-008', 'ev_charger', 'Shubra', 'idle', 95, 30.113, 31.252, 19),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-018', 'drone', 'Mokattam', 'active', 42, 30.018, 31.290, 20),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-035', 'scooter', 'Mokattam', 'fault', 38, 30.010, 31.312, 21),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-019', 'drone', 'Mokattam', 'idle', 81, 30.019, 31.316, 22),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-020', 'drone', 'Haram', 'active', 63, 30.002, 31.135, 23),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-036', 'scooter', 'Haram', 'charging', 14, 29.985, 31.160, 24),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-037', 'scooter', 'Haram', 'idle', 74, 30.001, 31.168, 25),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-021', 'drone', '6th of October', 'active', 90, 29.985, 30.920, 26),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-022', 'drone', '6th of October', 'active', 55, 29.960, 30.950, 27),
    ('fleet-demo-north', 'FMC-DEMO-N-EV-009', 'ev_charger', '6th of October', 'idle', 98, 29.982, 30.965, 28),
    ('fleet-demo-north', 'FMC-DEMO-N-EV-010', 'ev_charger', 'Maadi', 'idle', 89, 29.975, 31.285, 29),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-038', 'scooter', 'Downtown', 'active', 52, 30.062, 31.250, 30),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-023', 'drone', 'New Cairo', 'active', 76, 30.020, 31.445, 31),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-012', 'drone', 'Sidi Bishr', 'active', 69, 31.277, 29.970, 32),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-010', 'scooter', 'Sidi Bishr', 'active', 44, 31.262, 29.990, 33),
    ('fleet-demo-south', 'FMC-DEMO-S-EV-004', 'ev_charger', 'Sidi Bishr', 'idle', 97, 31.268, 30.000, 34),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-013', 'drone', 'Montaza', 'active', 86, 31.290, 30.025, 35),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-011', 'scooter', 'Montaza', 'charging', 29, 31.275, 30.045, 36),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-014', 'drone', 'Montaza', 'offline', 35, 31.292, 30.050, 37),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-015', 'drone', 'Agami', 'active', 58, 31.125, 29.755, 38),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-012', 'scooter', 'Agami', 'active', 73, 31.103, 29.770, 39),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-013', 'scooter', 'Agami', 'charging', 12, 31.122, 29.790, 40),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-016', 'drone', 'Amreya', 'active', 91, 31.035, 29.795, 41),
    ('fleet-demo-south', 'FMC-DEMO-S-EV-005', 'ev_charger', 'Amreya', 'idle', 84, 31.013, 29.810, 42),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-015', 'scooter', 'Amreya', 'fault', 40, 31.032, 29.827, 43),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-016', 'scooter', 'Alexandria Corniche', 'active', 61, 31.192, 29.912, 44),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-017', 'drone', 'Stanley', 'active', 79, 31.240, 29.950, 45),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-017', 'scooter', 'Smouha', 'active', 47, 31.197, 29.932, 46),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-024', 'drone', 'Port Said', 'active', 88, 31.271, 32.270, 47),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-039', 'scooter', 'Port Said', 'active', 61, 31.238, 32.296, 48),
    ('fleet-demo-north', 'FMC-DEMO-N-EV-011', 'ev_charger', 'Port Said', 'idle', 97, 31.266, 32.308, 49),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-025', 'drone', 'Mansoura', 'active', 73, 31.056, 31.360, 50),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-040', 'scooter', 'Mansoura', 'charging', 33, 31.023, 31.390, 51),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-026', 'drone', 'Mansoura', 'active', 54, 31.046, 31.406, 52),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-027', 'drone', 'Arish', 'active', 79, 31.141, 33.780, 53),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-041', 'scooter', 'Arish', 'active', 46, 31.109, 33.812, 54),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-042', 'scooter', 'Arish', 'idle', 68, 31.131, 33.826, 55),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-028', 'drone', 'Sharm El Sheikh', 'active', 91, 27.936, 34.300, 56),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-029', 'drone', 'Sharm El Sheikh', 'idle', 57, 27.904, 34.332, 57),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-043', 'scooter', 'Sharm El Sheikh', 'active', 82, 27.926, 34.346, 58),
    ('fleet-demo-north', 'FMC-DEMO-N-EV-012', 'ev_charger', 'Hurghada', 'idle', 65, 27.246, 33.790, 59),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-044', 'scooter', 'Hurghada', 'charging', 15, 27.214, 33.822, 60),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-030', 'drone', 'Hurghada', 'charging', 26, 27.236, 33.836, 61),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-031', 'drone', 'Assiut', 'active', 88, 27.196, 31.160, 62),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-045', 'scooter', 'Assiut', 'active', 61, 27.164, 31.192, 63),
    ('fleet-demo-north', 'FMC-DEMO-N-EV-013', 'ev_charger', 'Assiut', 'idle', 97, 27.186, 31.206, 64),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-032', 'drone', 'Luxor', 'active', 73, 25.711, 32.625, 65),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-046', 'scooter', 'Luxor', 'charging', 33, 25.679, 32.657, 66),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-033', 'drone', 'Luxor', 'active', 54, 25.701, 32.671, 67),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-034', 'drone', 'Aswan', 'offline', 24, 24.096, 32.890, 68),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-047', 'scooter', 'Aswan', 'active', 46, 24.064, 32.922, 69),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-048', 'scooter', 'Aswan', 'idle', 68, 24.086, 32.936, 70),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-035', 'drone', 'Marsa Matrouh', 'active', 91, 31.356, 27.215, 71),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-036', 'drone', 'Marsa Matrouh', 'idle', 57, 31.324, 27.247, 72),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-049', 'scooter', 'Marsa Matrouh', 'fault', 41, 31.346, 27.261, 73),
    ('fleet-demo-north', 'FMC-DEMO-N-EV-014', 'ev_charger', 'Dakhla', 'idle', 65, 25.511, 28.960, 74),
    ('fleet-demo-north', 'FMC-DEMO-N-SC-050', 'scooter', 'Dakhla', 'active', 38, 25.479, 28.992, 75),
    ('fleet-demo-north', 'FMC-DEMO-N-DR-037', 'drone', 'Dakhla', 'charging', 26, 25.501, 29.006, 76),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-018', 'drone', 'Siwa', 'offline', 29, 29.219, 25.500, 77),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-018', 'scooter', 'Siwa', 'active', 61, 29.187, 25.532, 78),
    ('fleet-demo-south', 'FMC-DEMO-S-EV-006', 'ev_charger', 'Siwa', 'idle', 97, 29.210, 25.542, 79),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-019', 'drone', 'Tanta', 'active', 73, 30.803, 30.980, 80),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-019', 'scooter', 'Tanta', 'charging', 33, 30.771, 31.012, 81),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-020', 'drone', 'Tanta', 'active', 54, 30.793, 31.026, 82),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-021', 'drone', 'Suez', 'active', 79, 29.991, 32.510, 83),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-020', 'scooter', 'Suez', 'active', 46, 29.959, 32.542, 84),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-021', 'scooter', 'Suez', 'fault', 36, 29.981, 32.556, 85),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-022', 'drone', 'Dahab', 'active', 91, 28.521, 34.475, 86),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-023', 'drone', 'Dahab', 'idle', 57, 28.489, 34.507, 87),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-022', 'scooter', 'Dahab', 'active', 82, 28.508, 34.513, 88),
    ('fleet-demo-south', 'FMC-DEMO-S-EV-007', 'ev_charger', 'Minya', 'idle', 65, 28.116, 30.730, 89),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-023', 'scooter', 'Minya', 'charging', 13, 28.084, 30.762, 90),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-024', 'drone', 'Minya', 'charging', 26, 28.106, 30.776, 91),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-025', 'drone', 'Sohag', 'active', 88, 26.573, 31.670, 92),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-024', 'scooter', 'Sohag', 'active', 61, 26.540, 31.700, 93),
    ('fleet-demo-south', 'FMC-DEMO-S-EV-008', 'ev_charger', 'Sohag', 'idle', 97, 26.563, 31.716, 94),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-026', 'drone', 'Qena', 'active', 73, 26.176, 32.700, 95),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-025', 'scooter', 'Qena', 'charging', 33, 26.144, 32.732, 96),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-027', 'drone', 'Qena', 'active', 54, 26.166, 32.746, 97),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-028', 'drone', 'Kharga', 'active', 79, 25.456, 30.530, 98),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-026', 'scooter', 'Kharga', 'active', 46, 25.423, 30.560, 99),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-027', 'scooter', 'Kharga', 'idle', 68, 25.446, 30.576, 100),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-029', 'drone', 'Marsa Alam', 'active', 91, 25.086, 34.860, 101),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-030', 'drone', 'Marsa Alam', 'idle', 57, 25.054, 34.892, 102),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-028', 'scooter', 'Marsa Alam', 'active', 82, 25.069, 34.894, 103),
    ('fleet-demo-south', 'FMC-DEMO-S-EV-009', 'ev_charger', 'Abu Simbel', 'idle', 65, 22.364, 31.593, 104),
    ('fleet-demo-south', 'FMC-DEMO-S-SC-029', 'scooter', 'Abu Simbel', 'active', 38, 22.348, 31.609, 105),
    ('fleet-demo-south', 'FMC-DEMO-S-DR-031', 'drone', 'Abu Simbel', 'charging', 26, 22.351, 31.641, 106)
) AS seed(tenant_slug, external_ref, kind, district_name, status, battery_pct,
          base_lat, base_lon, ordinal);

INSERT INTO public.vehicles (tenant_id, external_ref, kind, home_district_id, status)
SELECT t.id, seed.external_ref, seed.kind, d.id, seed.status
FROM demo_vehicle_seed AS seed
JOIN public.tenants AS t ON t.slug = seed.tenant_slug
JOIN public.districts AS d ON d.tenant_id = t.id AND d.name = seed.district_name
ON CONFLICT (tenant_id, external_ref) DO UPDATE
SET kind = EXCLUDED.kind,
    home_district_id = EXCLUDED.home_district_id,
    status = EXCLUDED.status,
    retired_at = NULL;

-- Keep exactly one generated day of samples for the demo vehicles on each run.
DELETE FROM public.telemetry AS telemetry
USING public.vehicles AS vehicle
WHERE telemetry.vehicle_id = vehicle.id
  AND vehicle.external_ref LIKE 'FMC-DEMO-%';

WITH demo_vehicles AS (
    SELECT v.id AS vehicle_id, v.tenant_id, seed.status, seed.battery_pct,
           seed.base_lat::double precision AS base_lat,
           seed.base_lon::double precision AS base_lon,
           seed.ordinal
    FROM demo_vehicle_seed AS seed
    JOIN public.tenants AS t ON t.slug = seed.tenant_slug
    JOIN public.vehicles AS v ON v.tenant_id = t.id AND v.external_ref = seed.external_ref
)
INSERT INTO public.telemetry
    (tenant_id, vehicle_id, ts, seq, lat, lon, heading_deg, speed_kmh, battery_pct, status)
SELECT v.tenant_id,
       v.vehicle_id,
       date_trunc('minute', now())
           - (sample.hour_ago + CASE WHEN v.status = 'offline' THEN 4 ELSE 0 END) * INTERVAL '1 hour',
       1000 + (23 - sample.hour_ago),
       v.base_lat + sin(((23 - sample.hour_ago + v.ordinal) * 0.35)::double precision) * 0.003,
       v.base_lon + cos(((23 - sample.hour_ago + v.ordinal) * 0.35)::double precision) * 0.004,
       ((23 - sample.hour_ago) * 17 + v.ordinal * 31) % 360,
       CASE v.status
           WHEN 'active' THEN 22 + ((23 - sample.hour_ago + v.ordinal) % 17)
           WHEN 'fault' THEN 3
           ELSE 0
       END,
       LEAST(100, v.battery_pct + sample.hour_ago * 0.6)::smallint,
       v.status
FROM demo_vehicles AS v
CROSS JOIN generate_series(0, 23) AS sample(hour_ago)
ON CONFLICT (vehicle_id, ts) DO UPDATE
SET seq = EXCLUDED.seq,
    lat = EXCLUDED.lat,
    lon = EXCLUDED.lon,
    heading_deg = EXCLUDED.heading_deg,
    speed_kmh = EXCLUDED.speed_kmh,
    battery_pct = EXCLUDED.battery_pct,
    status = EXCLUDED.status;

WITH seed(alert_key, tenant_slug, vehicle_ref, district_name, kind, severity,
          status, opened_hours, message, battery_pct) AS (
    VALUES
    ('north-low-battery',  'fleet-demo-north', 'FMC-DEMO-N-SC-014', NULL,            'low_battery',    'warning',  'open',         3, 'Scooter battery is below the reserve threshold', 18),
    ('north-offline',      'fleet-demo-north', 'FMC-DEMO-N-DR-011', NULL,            'vehicle_offline','critical', 'open',         5, 'Drone stopped reporting in New Cairo', NULL),
    ('north-fault',        'fleet-demo-north', 'FMC-DEMO-N-SC-021', NULL,            'vehicle_offline','warning',  'acknowledged',  8, 'Scooter has intermittent telemetry during a drivetrain fault', NULL),
    ('north-district',     'fleet-demo-north', NULL,                'Maadi',         'district_outage','warning',  'open',         2, 'Temporary service interruption reported in Maadi', NULL),
    ('south-offline',      'fleet-demo-south', 'FMC-DEMO-S-DR-009', NULL,            'vehicle_offline','critical', 'open',         6, 'Drone stopped reporting near Stanley', NULL),
    ('south-low-battery',  'fleet-demo-south', 'FMC-DEMO-S-SC-006', NULL,            'low_battery',    'warning',  'open',         4, 'Scooter battery is below the reserve threshold', 21),
    ('south-resolved',     'fleet-demo-south', 'FMC-DEMO-S-SC-006', NULL,            'low_battery',    'info',     'resolved',    30, 'Earlier low-battery event was resolved after charging', 12),
    ('north-offline-shubra', 'fleet-demo-north', 'FMC-DEMO-N-DR-017', NULL, 'vehicle_offline', 'critical', 'open', 7, 'Drone stopped reporting in Shubra', NULL),
    ('north-low-battery-haram', 'fleet-demo-north', 'FMC-DEMO-N-SC-036', NULL, 'low_battery', 'warning', 'open', 1, 'Scooter battery is below the reserve threshold', 14),
    ('north-fault-mokattam', 'fleet-demo-north', 'FMC-DEMO-N-SC-035', NULL, 'vehicle_offline', 'warning', 'acknowledged', 9, 'Scooter has intermittent telemetry during a brake fault', NULL),
    ('south-offline-montaza', 'fleet-demo-south', 'FMC-DEMO-S-DR-014', NULL, 'vehicle_offline', 'critical', 'open', 5, 'Drone stopped reporting near Montaza', NULL),
    ('south-low-battery-agami', 'fleet-demo-south', 'FMC-DEMO-S-SC-013', NULL, 'low_battery', 'warning', 'open', 2, 'Scooter battery is below the reserve threshold', 12),
    ('south-fault-amreya', 'fleet-demo-south', 'FMC-DEMO-S-SC-015', NULL, 'vehicle_offline', 'warning', 'acknowledged', 10, 'Scooter has intermittent telemetry during a motor fault', NULL),
    ('north-offline-aswan', 'fleet-demo-north', 'FMC-DEMO-N-DR-034', NULL, 'vehicle_offline', 'critical', 'open', 6, 'Drone stopped reporting in Aswan', NULL),
    ('north-low-battery-hurghada', 'fleet-demo-north', 'FMC-DEMO-N-SC-044', NULL, 'low_battery', 'warning', 'open', 2, 'Scooter battery is below the reserve threshold', 15),
    ('north-fault-matrouh', 'fleet-demo-north', 'FMC-DEMO-N-SC-049', NULL, 'vehicle_offline', 'warning', 'acknowledged', 11, 'Vehicle has intermittent telemetry during a motor fault', NULL),
    ('south-offline-siwa', 'fleet-demo-south', 'FMC-DEMO-S-DR-018', NULL, 'vehicle_offline', 'critical', 'open', 7, 'Drone stopped reporting near Siwa', NULL),
    ('south-low-battery-minya', 'fleet-demo-south', 'FMC-DEMO-S-SC-023', NULL, 'low_battery', 'warning', 'open', 3, 'Scooter battery is below the reserve threshold', 13),
    ('south-fault-suez', 'fleet-demo-south', 'FMC-DEMO-S-SC-021', NULL, 'vehicle_offline', 'warning', 'acknowledged', 12, 'Vehicle has intermittent telemetry during a brake fault', NULL)
)
INSERT INTO public.alerts
    (id, tenant_id, vehicle_id, district_id, kind, severity, status,
     opened_at, acknowledged_at, resolved_at, updated_at, detail)
SELECT md5('fleet-mission-demo-alert:' || seed.alert_key)::uuid,
       t.id,
       v.id,
       d.id,
       seed.kind,
       seed.severity,
       seed.status,
       now() - make_interval(hours => seed.opened_hours),
       CASE WHEN seed.status IN ('acknowledged', 'resolved')
            THEN now() - make_interval(hours => seed.opened_hours) + INTERVAL '20 minutes'
            ELSE NULL END,
       CASE WHEN seed.status = 'resolved'
            THEN now() - make_interval(hours => seed.opened_hours) + INTERVAL '1 hour'
            ELSE NULL END,
       now(),
       jsonb_strip_nulls(jsonb_build_object(
           'message', seed.message,
           'batteryPct', seed.battery_pct,
           'source', 'demo-seed'))
FROM seed
JOIN public.tenants AS t ON t.slug = seed.tenant_slug
LEFT JOIN public.vehicles AS v ON v.tenant_id = t.id AND v.external_ref = seed.vehicle_ref
LEFT JOIN public.districts AS d ON d.tenant_id = t.id AND d.name = seed.district_name
ON CONFLICT (id) DO UPDATE
SET tenant_id = EXCLUDED.tenant_id,
    vehicle_id = EXCLUDED.vehicle_id,
    district_id = EXCLUDED.district_id,
    kind = EXCLUDED.kind,
    severity = EXCLUDED.severity,
    status = EXCLUDED.status,
    opened_at = EXCLUDED.opened_at,
    acknowledged_at = EXCLUDED.acknowledged_at,
    resolved_at = EXCLUDED.resolved_at,
    updated_at = EXCLUDED.updated_at,
    detail = EXCLUDED.detail;

WITH dashboard_seed(tenant_slug, owner_email, name, is_shared) AS (
    VALUES
    ('fleet-demo-north', 'operator@fleet.local',       'North Operator Board', false),
    ('fleet-demo-north', 'ops.lead@fleet.local',       'North Shared Watchfloor', true),
    ('fleet-demo-south', 'south.operator@fleet.local', 'South Fleet Overview', true)
)
INSERT INTO public.dashboards (id, tenant_id, owner_id, name, is_shared)
SELECT md5('fleet-mission-demo-dashboard:' || seed.owner_email || ':' || seed.name)::uuid,
       t.id, u.id, seed.name, seed.is_shared
FROM dashboard_seed AS seed
JOIN public.tenants AS t ON t.slug = seed.tenant_slug
JOIN public.users AS u ON u.tenant_id = t.id AND u.email = seed.owner_email
ON CONFLICT (tenant_id, owner_id, name) DO UPDATE
SET is_shared = EXCLUDED.is_shared,
    updated_at = now();

-- Saving a dashboard in the app gives its widgets new ids, so an upsert alone would
-- stack the sample widgets on top of the saved ones.
DELETE FROM public.dashboard_widgets AS w
USING public.dashboards AS d
WHERE w.dashboard_id = d.id
  AND d.id IN (
    md5('fleet-mission-demo-dashboard:operator@fleet.local:North Operator Board')::uuid,
    md5('fleet-mission-demo-dashboard:ops.lead@fleet.local:North Shared Watchfloor')::uuid,
    md5('fleet-mission-demo-dashboard:south.operator@fleet.local:South Fleet Overview')::uuid
  );

WITH dashboard_seed(tenant_slug, owner_email, name, is_shared) AS (
    VALUES
    ('fleet-demo-north', 'operator@fleet.local',       'North Operator Board', false),
    ('fleet-demo-north', 'ops.lead@fleet.local',       'North Shared Watchfloor', true),
    ('fleet-demo-south', 'south.operator@fleet.local', 'South Fleet Overview', true)
), widget_seed(type, config, grid_x, grid_y, grid_w, grid_h) AS (
    VALUES
    ('map',         '{}'::jsonb,                  0, 0, 8, 8),
    ('live_chart',  '{}'::jsonb,                  8, 0, 4, 8),
    ('alert_list',  '{"status":"open"}'::jsonb, 0, 8, 8, 6),
    ('status_tiles','{}'::jsonb,                  8, 8, 4, 6)
)
INSERT INTO public.dashboard_widgets
    (id, tenant_id, dashboard_id, type, config, grid_x, grid_y, grid_w, grid_h)
SELECT md5('fleet-mission-demo-widget:' || dashboard_seed.owner_email || ':' || dashboard_seed.name || ':' || widget_seed.type)::uuid,
       d.tenant_id, d.id, widget_seed.type, widget_seed.config,
       widget_seed.grid_x, widget_seed.grid_y, widget_seed.grid_w, widget_seed.grid_h
FROM dashboard_seed
JOIN public.tenants AS t ON t.slug = dashboard_seed.tenant_slug
JOIN public.users AS u ON u.tenant_id = t.id AND u.email = dashboard_seed.owner_email
JOIN public.dashboards AS d ON d.tenant_id = t.id AND d.owner_id = u.id AND d.name = dashboard_seed.name
CROSS JOIN widget_seed
ON CONFLICT (id) DO UPDATE
SET tenant_id = EXCLUDED.tenant_id,
    dashboard_id = EXCLUDED.dashboard_id,
    type = EXCLUDED.type,
    config = EXCLUDED.config,
    grid_x = EXCLUDED.grid_x,
    grid_y = EXCLUDED.grid_y,
    grid_w = EXCLUDED.grid_w,
    grid_h = EXCLUDED.grid_h;

COMMIT;

-- Demo logins (all use the local-only password printed at the top):
-- operator@fleet.local        operator, Fleet Demo North
-- ops.lead@fleet.local        operator, Fleet Demo North
-- viewer@fleet.local          viewer,   Fleet Demo North
-- south.operator@fleet.local  operator, Fleet Demo South
-- south.viewer@fleet.local    viewer,   Fleet Demo South
