/*
 * Local use only, loaded before the server by compose.app.yaml. The browser and this server must use the same
 * address for Keycloak, http://localhost:8081. Inside a container that is the container itself, so this passes
 * the connections on to the Keycloak container.
 */
import { connect, createServer } from "node:net";

const [host, port] = (process.env.LOGIN_TARGET ?? "keycloak:8080").split(":");

createServer((client) => {
  const keycloak = connect(Number(port), host);
  client.on("error", () => keycloak.destroy());
  keycloak.on("error", () => client.destroy());
  client.pipe(keycloak).pipe(client);
}).listen(Number(process.env.LOGIN_PORT ?? 8081), "localhost");
