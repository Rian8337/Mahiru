// Must be the first import of every entry point, so env vars are loaded before other modules read process.env.
import { loadEnvironmentFile } from "@core/loadEnvironmentFile";

loadEnvironmentFile();
