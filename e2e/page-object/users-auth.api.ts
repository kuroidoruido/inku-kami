import { APIRequestContext } from "@playwright/test";

export interface UserCredentials {
    username: string;
    accessToken: string;
}

export interface UserTokenInfos {
    username: string;
    expires: number;
}

export class UsersAuthApi {
    constructor(private request: APIRequestContext) {}

    login(credentials: { username: string; password: string }) {
        return this.request.post<UserCredentials>("/api/login", {
            headers: { "Content-Type": "application/json" },
            data: JSON.stringify(credentials),
        });
    }

    tokenInfo(accessToken: string) {
        return this.request.get<UserTokenInfos>("/api/tokeninfo", {
            headers: { "Authorization": `Bearer ${accessToken}` },
        });
    }
}
