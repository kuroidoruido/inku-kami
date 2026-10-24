import { isNotDefinedOrEmpty } from "@anthonypena/fp";

export function toPascalCase(s: string): string {
    if (isNotDefinedOrEmpty(s)) {
        return "";
    }
    return s.split(/\s/).map((part) =>
        part.substring(0, 1).toLocaleUpperCase() +
        part.substring(1).toLocaleLowerCase()
    ).join("");
}
