# Keycloak theme

Gives Keycloak's login, register, email confirmation, password and error pages the look of the app. Passwords are entered only on Keycloak's own pages; the app never sees them.

| Path                                       | Content                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------- |
| `bureauflow/login/theme.properties`        | Connects Keycloak's pages to our CSS classes                              |
| `bureauflow/login/resources/css/login.css` | Layout, fields and buttons, matching the app's components                 |
| `bureauflow/login/messages`                | Wording                                                                   |
| `bureauflow/login/resources/generated`     | Colors, font and icon, copied from the app by `pnpm generate`. Never edit |
| `preview`                                  | A throwaway Keycloak for working on the theme                             |

No Keycloak page is copied, so its security fixes arrive with each upgrade. After an upgrade, change the version in `preview/compose.yaml` and run the theme tests.

## Work on it

```bash
pnpm theme:preview
```

Open the [preview login page](http://localhost:8082/realms/preview/protocol/openid-connect/auth?client_id=preview&response_type=code&scope=openid&redirect_uri=http://localhost:3000/login) and reload it after each change. Its emails arrive at http://localhost:8083. Then run `pnpm e2e keycloak-theme` (the app must be running too, because the tests compare both) and `pnpm theme:stop`.

To change a color for the app and Keycloak together, edit `src/app/globals.css` and run `pnpm generate`.

## Use it in the backend

The backend repository runs the real Keycloak, so the change is made there:

1. Copy `keycloak-theme/bureauflow` to `infrastructure/docker/keycloak-themes/bureauflow`.
2. In `compose.yaml`, add this to the volumes of `keycloak`: `./infrastructure/docker/keycloak-themes:/opt/keycloak/themes:ro`.
3. In `infrastructure/docker/keycloak/bureauflow-realm.json`, add `"loginTheme": "bureauflow"` beside `"realm"`.
4. Run `docker compose up --detach --force-recreate --wait keycloak`. This creates the local realm again: the demo users stay the same, but users you registered yourself are lost.
