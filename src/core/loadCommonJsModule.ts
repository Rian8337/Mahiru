import { createRequire } from "node:module";

// Absolute paths do not depend on where the require function is anchored.
const requireModule = createRequire(__filename);

/**
 * Loads a compiled module the way `require` does, and returns its `exports`.
 *
 * Use this to load modules by a path that has no extension, for example a
 * handler folder's file. With `module: node20`, `import()` is a native ESM
 * import, which cannot resolve extensionless paths or absolute Windows paths.
 *
 * @param path The absolute path of the module, with or without the extension.
 * @returns The `exports` of the module.
 * @throws If the module cannot be found or throws while loading.
 */
export function loadCommonJsModule<T>(path: string): T {
    // The caller names the shape of the module, like the type annotation on an
    // `import()` result did.
    const exported: T = requireModule(path);

    return exported;
}
