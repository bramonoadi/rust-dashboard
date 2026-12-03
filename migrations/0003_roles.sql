-- Roles become rows with a set of permissions; users.role points at roles.key.
CREATE TABLE roles (
    id          UUID PRIMARY KEY,
    key         TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    color       TEXT NOT NULL DEFAULT 'gray'
                CHECK (color IN ('blue', 'green', 'amber', 'red', 'violet', 'gray')),
    permissions TEXT[] NOT NULL DEFAULT '{}',
    is_system   BOOLEAN NOT NULL DEFAULT false,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX roles_name_lower_idx ON roles (lower(name));

-- The three roles the app shipped with, with the access they had in code.
INSERT INTO roles (id, key, name, description, color, permissions, is_system) VALUES
    (gen_random_uuid(), 'admin', 'Admin', 'Full access, including users and roles.', 'blue',
     ARRAY['dashboard.view', 'orders.view', 'orders.update', 'products.view', 'products.create',
           'products.update', 'products.delete', 'users.view', 'users.create', 'users.update',
           'users.delete', 'roles.view', 'roles.manage'], true),
    (gen_random_uuid(), 'editor', 'Editor', 'Runs the shop: orders and the catalogue.', 'green',
     ARRAY['dashboard.view', 'orders.view', 'orders.update', 'products.view', 'products.create',
           'products.update', 'users.view', 'roles.view'], true),
    (gen_random_uuid(), 'viewer', 'Viewer', 'Read-only access to the dashboard.', 'gray',
     ARRAY['dashboard.view', 'orders.view', 'products.view', 'users.view', 'roles.view'], true);

ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users
    ADD CONSTRAINT users_role_fkey FOREIGN KEY (role) REFERENCES roles (key) ON UPDATE CASCADE;
CREATE INDEX users_role_idx ON users (role);
