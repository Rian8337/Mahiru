// None of these classes use `Injectable`, so register.ts does not import this barrel yet.
export { ConfigService } from "./config/ConfigService";
export type { Environment } from "./config/environmentSchema";
export type { IConfigService } from "./config/IConfigService";
