export const genres = ["Trinh thám", "Kỳ ảo", "Đời thường", "Thể thao", "Phiêu lưu", "Học đường"];

const themes = {
  "trinh thám": { scene: "mystery", palette: ["#1f2440", "#3a436e", "#f4d38a"] },
  "kỳ ảo": { scene: "fantasy", palette: ["#241f4b", "#54489c", "#f3cf8a"] },
  "đời thường": { scene: "slice", palette: ["#2c3e50", "#5d82a3", "#f6d6a6"] },
  "thể thao": { scene: "sports", palette: ["#1b3147", "#2b6ca3", "#ffd166"] },
  "phiêu lưu": { scene: "adventure", palette: ["#163a47", "#247ba0", "#ffe08a"] },
  "học đường": { scene: "library", palette: ["#422341", "#994862", "#ffd4a8"] },
};

export function themeFor(book) {
  const key = String(book?.genre || "").trim().replace(/\s+/g, " ").toLowerCase();
  return Object.hasOwn(themes, key) ? themes[key] : { scene: "fantasy", palette: ["#252042", "#4f448f", "#f2cf88"] };
}
