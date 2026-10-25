import fs from "node:fs/promises";
import path from "node:path";

const DATA_ROOT = process.env.DATA_ROOT ?? "/tmp/inku-kami-store";

function getPath(...fragments: string[]): string {
    return path.join(DATA_ROOT, ...fragments);
}

function readJson<T>(path: string): Promise<T> {
    return fs.readFile(path, "utf-8").then((str): T => JSON.parse(str));
}

export interface UserInfos {
    password: string;
}

export class StorageHelper {
    getUser(username: string) {
        return readJson<UserInfos>(getPath(username, "infos.json"));
    }

    async clear() {
        await fs.rm(DATA_ROOT, { recursive: true, force: true });
        await fs.mkdir(DATA_ROOT, { recursive: true });
        await fs.mkdir(path.join(DATA_ROOT, "JohnJohn"), { recursive: true });
        await fs.copyFile(
            path.resolve(DATA_ROOT, "../../store-example/JohnJohn/infos.json"),
            path.join(DATA_ROOT, "JohnJohn/infos.json"),
        );
    }
}
