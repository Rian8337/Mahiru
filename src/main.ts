import "reflect-metadata";
import "./environment";
import { bootstrap } from "@core/bootstrap";
import { ConsolaLogger } from "@services/logging/ConsolaLogger";
import consola from "consola";

process.env.UV_THREADPOOL_SIZE = "128";

consola.wrapAll();

void bootstrap({ logger: new ConsolaLogger() });
