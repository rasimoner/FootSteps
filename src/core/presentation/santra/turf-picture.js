// The broadcast turf picture, loaded once for every stage that lays it.
let picture;

export function turfPicture() {
  if (picture) return picture;
  picture = new Image();
  picture.src = new URL('./turf.webp', import.meta.url).href;
  return picture;
}

export async function loadTurfPicture() {
  await turfPicture().decode();
  return picture;
}
