import fs from "node:fs/promises";
import path from "node:path";
import { addDays, endOfToday } from "date-fns";
import { Persona } from "../persona";
import { randomUUIDv7 } from "node:crypto";

const DATA_ROOT = process.env.DATA_ROOT ?? "/tmp/inku-kami-store";

function getPath(...fragments: string[]): string {
    return path.join(DATA_ROOT, ...fragments);
}

function readJson<T>(path: string): Promise<T> {
    return fs.readFile(path, "utf-8").then((str): T => JSON.parse(str)).catch(
        () => ({} as T),
    );
}

function writeJson<T>(path: string, x: T): Promise<void> {
    return fs.writeFile(path, JSON.stringify(x), "utf-8");
}

export type Theme = "dark" | "light" | "system";

export interface UserInfos {
    password: string;
    startOfYear: string;
    theme: Theme;
}

export type ToggleFeature = "signin";

export class StorageHelper {
    getUser(username: string) {
        return readJson<UserInfos>(getPath(username, "infos.json"));
    }

    async setUserTheme(user: typeof Persona.users.John, theme: Theme) {
        const username = user.username;
        const userConfig = await this.getUser(username);
        userConfig.theme = theme;
        return writeJson(getPath(username, "infos.json"), userConfig);
    }

    async setToggleFeature(toggleFeature: ToggleFeature, state: boolean) {
        const features = await readJson<Record<ToggleFeature, boolean>>(
            getPath("features.json"),
        ) ?? {};
        features[toggleFeature] = state;
        await writeJson(getPath("features.json"), features);
    }

    async createToken(user: typeof Persona.users.John, expires = 30) {
        const accessToken = randomUUIDv7();
        const token = {
            username: user.username,
            accessToken,
            expires: addDays(endOfToday(), expires),
        };
        await fs.writeFile(
            path.join(DATA_ROOT, ".tokens", `${accessToken}.json`),
            JSON.stringify(token),
            "utf-8",
        );
        return token;
    }

    async clear() {
        await fs.rm(DATA_ROOT, { recursive: true, force: true });
        await fs.mkdir(DATA_ROOT, { recursive: true });
        await fs.mkdir(path.join(DATA_ROOT, ".tokens"), { recursive: true });
        await fs.mkdir(path.join(DATA_ROOT, "JohnJohn"), { recursive: true });
        await fs.copyFile(
            path.resolve(DATA_ROOT, "../../store-example/JohnJohn/infos.json"),
            path.join(DATA_ROOT, "JohnJohn/infos.json"),
        );
        await fs.copyFile(
            path.resolve(DATA_ROOT, "../../store-example/JohnJohn/books.json"),
            path.join(DATA_ROOT, "JohnJohn/books.json"),
        );
        await fs.mkdir(path.join(DATA_ROOT, "JaneJane"), { recursive: true });
        await fs.copyFile(
            path.resolve(DATA_ROOT, "../../store-example/JaneJane/infos.json"),
            path.join(DATA_ROOT, "JaneJane/infos.json"),
        );
        await fs.copyFile(
            path.resolve(DATA_ROOT, "../../store-example/JaneJane/books.json"),
            path.join(DATA_ROOT, "JaneJane/books.json"),
        );
        this.setToggleFeature("signin", true);
    }
}
