export const teams = [
  ["k-pop", "K-pop"],
  ["skit-drama", "스킷 드라마"],
  ["gospel-keyring", "복음 키링 만들기"],
  ["tattoo-sticker", "타투스티커"],
  ["calligraphy", "한글이름 캘리그라피 (Calligraphy)"],
  ["balloon-art", "풍선아트"],
  ["praise-motion", "전체 찬양 및 율동"],
  ["school-supplies", "학용품 증정"],
] as const;
export const openTeams = teams.filter(([slug]) => slug === "balloon-art");
export const boardRoot = "/mission/thailand-2027/boards";
export function findTeam(slug: string) {
  return openTeams.find(([id]) => id === slug);
}
export function photoUrl(team: string, post: string, id: string) {
  return boardRoot + "/" + team + "/photos/" + id + "?post=" + post;
}
