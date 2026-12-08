// Metro resolves an image import to an asset id (a number), which the host turns into a
// source through the `resolveAssetSource` mount option (main.ts).
declare module '*.png' {
  const asset: number;
  export default asset;
}
