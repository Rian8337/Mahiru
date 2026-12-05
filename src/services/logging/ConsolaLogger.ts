import { Injectable } from "@dependencies/decorator";
import { dependencyTokens } from "@dependencies/tokens";
import consola from "consola";
import type { ILogger } from "./ILogger";

/**
 * A logger that writes to the console through `consola`.
 */
@Injectable(dependencyTokens.logger)
export class ConsolaLogger implements ILogger {
    info(message: string, ...args: unknown[]) {
        consola.info(message, ...args);
    }

    success(message: string, ...args: unknown[]) {
        consola.success(message, ...args);
    }

    warn(message: string, ...args: unknown[]) {
        consola.warn(message, ...args);
    }

    error(message: string, ...args: unknown[]) {
        consola.error(message, ...args);
    }
}
