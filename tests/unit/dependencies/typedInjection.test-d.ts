// Only `pnpm type-check` reads this file. Vitest does not run it, because doing
// so would register its classes globally.
import { Injectable, MultiInjectable } from "@dependencies/decorator";
import { inject, injectAll } from "@dependencies/inject";
import type { MultiToken, SingleToken } from "@dependencies/tokenTypes";

interface A {
    a: string;
}

interface B {
    b: string;
}

declare const a: SingleToken<A>;
declare const b: SingleToken<B>;
declare const many: MultiToken<A>;

export class Accepted {
    constructor(
        @inject(a) readonly first: A,
        @inject(b) readonly second: B,
        @injectAll(many) readonly all: A[],
    ) {}
}

export class Reordered {
    constructor(
        @injectAll(many) readonly all: A[],
        @inject(b) readonly second: B,
        @inject(a) readonly first: A,
    ) {}
}

export class Mismatches {
    constructor(
        // @ts-expect-error: wrong type for the first parameter
        @inject(a) readonly first: B,
        @inject(b) readonly second: B,
        // @ts-expect-error: wrong type for a later parameter
        @inject(b) readonly third: A,
        // @ts-expect-error: not an array
        @injectAll(many) readonly fourth: A,
        // @ts-expect-error: multi token
        @inject(many) readonly fifth: A,
        // @ts-expect-error: single token
        @injectAll(a) readonly sixth: A[],
    ) {}
}

// @ts-expect-error: the class does not implement the token's type
@Injectable(a)
export class WrongSingle implements B {
    b = "";
}

// @ts-expect-error: the class does not implement the token's type
@MultiInjectable(many)
export class WrongMulti implements B {
    b = "";
}

// @ts-expect-error: multi token
@Injectable(many)
export class MultiAsSingle implements A {
    a = "";
}

// @ts-expect-error: single token
@MultiInjectable(a)
export class SingleAsMulti implements A {
    a = "";
}
