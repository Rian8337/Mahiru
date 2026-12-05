import type { resources } from "./resources";

declare module "i18next" {
    interface CustomTypeOptions {
        defaultNS: "common";
        // `en` is the fallback language, so it defines the valid keys.
        resources: (typeof resources)["en"];
    }
}
