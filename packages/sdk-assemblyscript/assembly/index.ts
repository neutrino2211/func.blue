/**
 * func.blue SDK for AssemblyScript
 *
 * @example
 * ```typescript
 * import { readInput, writeOutput, JSON } from "@func.blue/sdk-assemblyscript";
 *
 * export function handler(): void {
 *   const input = readInput();
 *   const request = JSON.parse<Request>(input);
 *
 *   const response = new Response();
 *   response.greeting = "Hello, " + (request.name || "World") + "!";
 *
 *   writeOutput(JSON.stringify(response));
 * }
 * ```
 */

export * from "./io";
export * from "./env";
export * from "./http";
export * from "./kv";
export * from "./atproto";
