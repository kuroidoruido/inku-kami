import { isDefinedAndNotEmpty } from "@anthonypena/fp";
import { APIRequestContext } from "@playwright/test";

export type Filter = [string, string];

export class BooksApi {
    constructor(private request: APIRequestContext) {}

    BooksFilters = {
        state: (value: "all" | "pending" | "done"): Filter => ["state", value],
    };

    getBooks(
        username: string,
        accessToken: string | null,
        filters: Filter[] = [],
    ) {
        const headers: Record<string, string> =
            isDefinedAndNotEmpty(accessToken)
                ? { "Authorization": `Bearer ${accessToken}` }
                : {};
        const queryParams = isDefinedAndNotEmpty(filters)
            ? `?${new URLSearchParams(filters).toString()}`
            : "";
        return this.request.get(
            `/api/users/${username}/books${queryParams}`,
            { headers },
        );
    }
}
