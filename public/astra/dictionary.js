export const dictionaryCategories = [
  ["type", "글자·자막", "제목이 튀어나오고, 단어가 켜지고, 자막이 따라붙는 것", "📝"],
  ["number", "숫자·차트", "숫자가 굴러가고, 그래프가 자라고, 구조가 차례로 열리는 것", "📊"],
  ["click", "클릭·반응", "커서가 누르고, 체크가 켜지고, 알림이 뜨는 작은 움직임", "👆"],
  ["screen", "화면 목업", "앱 창·브라우저·카드를 진짜 화면처럼 보여주는 것", "🖥"],
  ["transition", "전환·편집", "장면이 넘어가는 방식과 컷 리듬", "✂️"],
  ["bg", "배경·질감", "화면이 휑하지 않게 뒤에 깔리는 것", "🎨"],
  ["3d", "3D·빛·입자", "입체, 빛 번짐, 입자, 글리치", "💎"],
  ["logo", "로고·오프닝", "로고 등장, 오프닝 타이틀, 움직이는 표지", "✨"],
  ["format", "영상 포맷", "영상 한 편의 형식: 설명 영상, 후기, 결산, 광고", "🎬"],
  ["sound", "소리", "효과음·배경음악 넣고 점검하기", "🔊"],
  ["plan", "기획·다듬기", "레퍼런스 뜯기, 프롬프트 쓰기, 어색한 움직임 고치기", "🧭"],
  ["tool", "도구·파일", "만드는 도구와 GIF·로티·릴스 규격 내보내기", "🧰"],
];

// ── 미니 예시 그림 (key → HTML) ──
const dots = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const CUR = `<svg width="13" height="17" viewBox="0 0 13 17" style="display:block"><path d="M1 1V14L4.5 10.6 7.2 16 9.3 15 6.6 9.8H11.6Z" fill="var(--ink)" stroke="var(--card)" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
const skelBars = (n = 3) => dots(n, i => `<i style="display:block;height:${i ? 6 : 9}px;margin-bottom:7px;border-radius:3px;width:${i ? 90 - i * 12 : 60}%;background:${i ? "var(--mute)" : "var(--acc)"}"></i>`);
const winTop = `<div style="height:12px;border-bottom:1.5px solid var(--ink);display:flex;gap:3px;padding:3px 5px">${dots(3, () => `<i style="width:5px;height:5px;border-radius:3px;background:var(--mute)"></i>`)}</div>`;
const person = (c, w = 56) => `<div style="position:absolute;left:50%;bottom:0;margin-left:-${w / 2}px;width:${w}px;height:${w * 1.1}px;border-radius:${w / 2}px ${w / 2}px 0 0;background:${c}"></div><div style="position:absolute;left:50%;bottom:${w}px;margin-left:-${w * .29}px;width:${w * .58}px;height:${w * .6}px;border-radius:${w * .3}px;background:${c}"></div>`;

const demos = {
  // 글자·자막
  split: () => `<div class="c" style="font-weight:900;font-size:26px;gap:1px">${"MOTION".split("").map((ch, i) => `<span style="display:inline-block;animation:drop 3s ${i * .09}s infinite both;${i === 2 ? "color:var(--acc)" : ""}">${ch}</span>`).join("")}</div>`,
  mask: () => `<div class="c" style="flex-direction:column;gap:2px;font-family:'Nanum Myeongjo',Batang,serif;font-weight:800;font-size:22px">${["오늘", "하나만"].map((t, i) => `<div style="overflow:hidden;line-height:1.2"><div style="animation:rise 3s ${i * .18}s infinite both;${i ? "color:var(--acc)" : ""}">${t}</div></div>`).join("")}</div>`,
  blurin: () => `<div class="c" style="flex-direction:column;gap:6px">${["본문이", "흐릿하게", "또렷해져요"].map((t, i) => `<b style="font-size:15px;animation:blr 3s ${i * .25}s infinite both">${t}</b>`).join("")}</div>`,
  typing: () => `<div class="c" style="padding:0 10px"><div style="display:flex;align-items:center;border:1.5px solid var(--ink);border-radius:8px;padding:7px 8px;background:var(--card);width:100%;height:32px"><span style="font-weight:700;font-size:12px;white-space:nowrap;overflow:hidden;width:0;--w:7.4em;animation:typeE 3.4s steps(9) infinite">오늘 할 일 정리</span><i style="flex:none;width:2px;height:14px;background:var(--acc);margin-left:1px;animation:blink .7s steps(1) infinite"></i></div></div>`,
  stream: () => `<div style="position:absolute;inset:24px 9px;background:var(--card);border:1.5px solid var(--line);border-radius:10px;padding:8px;font-size:11.5px;line-height:1.6;font-weight:600"><div style="font-size:9px;color:var(--acc);font-weight:800;margin-bottom:3px">AI</div>${"요약하면 핵심은 세 가지예요. 정리, 자동화, 점검".split(" ").map((w, i) => `<span style="display:inline-block;margin-right:3px;animation:fu 4s ${i * .18}s infinite both">${w}</span>`).join("")}</div>`,
  karaoke: () => `<div class="c" style="flex-wrap:wrap;padding:12px;gap:4px;font-weight:800;font-size:17px;align-content:center">${"지금 말하는 단어만 켜져요".split(" ").map((w, i) => `<span style="animation:lit 3s ${i * .45}s infinite steps(1);opacity:.25;${i === 2 ? "color:var(--acc)" : ""}">${w}</span>`).join("")}</div>`,
  twoline: () => `<div class="night"></div><div class="c" style="flex-direction:column;gap:2px;font-weight:900;font-size:18px;text-align:center"><div style="color:#fff">${["이거", "하나면"].map((w, i) => `<span style="display:inline-block;margin:0 2px;animation:pop 3s ${i * .2}s infinite both">${w}</span>`).join("")}</div><div style="color:var(--glow);-webkit-text-stroke:.7px #fff">${["10분", "컷"].map((w, i) => `<span style="display:inline-block;margin:0 2px;animation:pop 3s ${.45 + i * .2}s infinite both">${w}</span>`).join("")}</div></div>`,
  lower3: () => `<div style="position:absolute;inset:0;background:linear-gradient(180deg,var(--stage),var(--mute))"></div>${person("var(--plum)", 50)}<div style="position:absolute;left:8px;bottom:18px;animation:slideR 3s infinite"><div style="background:var(--ink);color:var(--bg);font-weight:800;font-size:13px;padding:4px 8px">김민지</div><div style="background:var(--acc);color:#fff;font-size:10px;padding:2px 8px">콘텐츠 마케터</div></div>`,
  eyebrow: () => `<div style="position:absolute;left:12px;right:12px;top:52px"><div style="font-size:9px;letter-spacing:.25em;font-weight:800;color:var(--acc);animation:slideIn 3s infinite both">STEP 01 · 준비</div><b style="display:block;font-size:21px;margin-top:4px;letter-spacing:-.5px;animation:slideIn 3s .2s infinite both">세팅 3분</b></div>`,
  rule: () => `<div style="position:absolute;inset:44px 14px"><b style="font-size:16px">제목</b><i style="display:block;height:3px;background:var(--acc);margin-top:8px;transform-origin:left;animation:strike 3s infinite both"></i><div style="margin-top:10px">${dots(3, i => `<i style="display:block;height:5px;margin-bottom:6px;width:${85 - i * 15}%;background:var(--mute);border-radius:3px"></i>`)}</div></div>`,
  highlight: () => `<div style="position:absolute;inset:34px 12px;font-size:11px;line-height:1.9;color:var(--sub)">AI 도구는 많지만<br><span style="color:var(--ink);font-weight:800;background:linear-gradient(transparent 50%,var(--soft) 50%) no-repeat;background-size:0 100%;animation:mark 3s infinite">핵심은 하나예요</span><br>오늘 하나만 써보세요</div>`,
  textbehind: () => `<div style="position:absolute;inset:0;background:linear-gradient(180deg,var(--soft),var(--stage))"></div><div class="c" style="align-items:flex-start;padding-top:20px"><b style="font-size:54px;font-weight:900;letter-spacing:-2px;color:var(--acc);animation:bigIn 3s infinite both">AI</b></div>${person("var(--ink)", 58)}`,
  watermark: () => `<div style="position:absolute;right:-6px;top:-10px;font-size:120px;font-weight:900;line-height:1;color:var(--acc);opacity:.14;animation:fade 4s infinite both">07</div><div style="position:absolute;left:12px;bottom:20px;font-weight:800;font-size:14px">일곱 번째</div>`,

  // 숫자·차트
  odo: () => `<div class="c" style="flex-direction:column"><b style="font-size:26px;font-variant-numeric:tabular-nums" data-odo="72000">0</b><span style="font-size:10px;color:var(--sub)">조회수</span></div>`,
  slot: () => `<div class="c" style="flex-direction:column;gap:4px"><div style="display:flex;font-weight:900;font-size:24px;line-height:30px;height:30px;overflow:hidden;font-variant-numeric:tabular-nums">${[4, 8, 5, 2].map((d, i) => `${i === 1 ? "<div>,</div>" : ""}<div style="--d:${d + 10};animation:roll 3.2s ${i * .12}s cubic-bezier(.2,.8,.2,1) infinite both;${i === 3 ? "color:var(--acc)" : ""}">${dots(20, k => `<div>${k % 10}</div>`)}</div>`).join("")}</div><span style="font-size:10px;color:var(--sub)">팔로워</span></div>`,
  gauge: () => `<div style="position:absolute;left:14px;right:14px;top:58px"><div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;margin-bottom:6px"><span>진행</span><span data-gauge="12">0/12</span></div><div style="height:10px;border-radius:5px;background:var(--mute);overflow:hidden"><i style="display:block;height:100%;background:var(--acc);transform-origin:left;animation:fill 3s infinite both"></i></div></div>`,
  barline: () => `<div style="position:absolute;inset:28px 14px 20px;display:flex;align-items:flex-end;gap:7px">${[40, 65, 50, 90, 75].map((h, i) => `<div style="flex:1;height:${h}%;background:${i === 3 ? "var(--acc)" : "var(--ink)"};transform-origin:bottom;animation:grow 3.2s ${i * .12}s infinite both"></div>`).join("")}</div><svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;left:14px;top:28px;width:calc(100% - 28px);height:calc(100% - 48px)"><polyline points="10,62 30,37 50,52 70,12 90,27" fill="none" stroke="var(--acc)" stroke-width="4" style="--L:160;stroke-dasharray:160;animation:draw 3.2s .8s infinite"/></svg>`,
  race: () => `<div style="position:absolute;inset:36px 10px">${[["A", "70%", "raceA"], ["B", "", "raceB"], ["C", "40%", ""]].map(([t, w, a], i) => `<div style="position:absolute;left:0;right:0;top:${i * 30}px;height:22px;display:flex;align-items:center;gap:5px;font-size:10px;font-weight:800;${a ? `animation:${a} 4s infinite` : ""}"><span style="width:10px">${t}</span><i style="height:16px;border-radius:3px;background:${i === 1 ? "var(--acc)" : "var(--ink)"};${w ? `width:${w}` : "animation:growB 4s infinite"}"></i></div>`).join("")}</div>`,
  infographic: () => `<div class="c" style="flex-direction:column;gap:9px;align-items:flex-start;padding-left:30px">${[["3분", "세팅"], ["12장", "자료"], ["98%", "완료"]].map(([n, t], i) => `<div style="display:flex;align-items:center;gap:7px;animation:pop 3s ${i * .25}s infinite both"><i style="width:14px;height:14px;border-radius:4px;background:${i === 1 ? "var(--acc)" : "var(--ink)"}"></i><b style="font-size:15px">${n}</b><span style="font-size:10px;color:var(--sub)">${t}</span></div>`).join("")}</div>`,
  flow: () => `<svg viewBox="0 0 128 150" style="position:absolute;inset:0"><rect x="14" y="20" width="40" height="26" rx="6" fill="var(--ink)" style="transform-box:fill-box;transform-origin:center;animation:pop 3.6s infinite both"/><rect x="74" y="62" width="40" height="26" rx="6" fill="var(--ink)" style="transform-box:fill-box;transform-origin:center;animation:pop 3.6s .3s infinite both"/><rect x="14" y="104" width="40" height="26" rx="6" fill="var(--acc)" style="transform-box:fill-box;transform-origin:center;animation:pop 3.6s .6s infinite both"/><path d="M34 46 V75 H74 M94 88 V117 H54" fill="none" stroke="var(--mute)" stroke-width="3"/></svg><i style="position:absolute;width:9px;height:9px;margin:-4px 0 0 -4px;border-radius:5px;background:var(--acc);offset-path:path('M34 46 V75 H74 M94 88 V117 H54');offset-rotate:0deg;animation:flow 2.4s linear infinite"></i>`,
  fantree: () => `<svg viewBox="0 0 128 150" style="position:absolute;inset:0"><rect x="46" y="18" width="36" height="24" rx="6" fill="var(--ink)"/>${["M64 42 C64 72 24 72 24 102", "M64 42 V102", "M64 42 C64 72 104 72 104 102"].map((d, i) => `<path d="${d}" fill="none" stroke="var(--mute)" stroke-width="3" style="--L:100;stroke-dasharray:100;animation:draw 3.4s ${i * .15}s infinite"/>`).join("")}${[24, 64, 104].map((x, i) => `<rect x="${x - 15}" y="102" width="30" height="24" rx="6" fill="${i === 1 ? "var(--acc)" : "var(--ink)"}" style="transform-box:fill-box;transform-origin:center;animation:pop 3.4s ${.7 + i * .2}s infinite both"/>`).join("")}</svg>`,
  calendar: () => `<div style="position:absolute;inset:18px 10px"><div style="display:grid;grid-template-columns:repeat(5,1fr);gap:3px">${dots(20, i => `<i style="height:16px;border-radius:3px;background:var(--mute);position:relative;overflow:hidden">${[1, 3, 6, 7, 9, 12, 13, 16, 18].includes(i) ? `<b style="position:absolute;inset:0;background:${i % 3 ? "var(--ink)" : "var(--acc)"};animation:pop 3.6s ${([1, 3, 6, 7, 9, 12, 13, 16, 18].indexOf(i)) * .1}s infinite both"></b>` : ""}</i>`)}</div><div style="margin-top:14px;text-align:center"><span style="display:inline-block;font-size:11px;font-weight:800;background:var(--ink);color:var(--bg);padding:3px 9px;border-radius:10px;animation:pop 3.6s 1.1s infinite both">14시간 → 6분</span></div></div>`,
  particles: () => `<div class="c">${dots(26, i => `<i style="position:absolute;width:4px;height:4px;border-radius:2px;background:${i % 4 ? "var(--ink)" : "var(--acc)"};--x:${Math.cos(i) * 60}px;--y:${Math.sin(i * 1.7) * 70}px;animation:pull 3s ${i * .02}s infinite both"></i>`)}<b style="font-size:30px;animation:fade 3s infinite both">10K</b></div>`,
  countdown: () => `<div class="c" style="perspective:200px"><div style="font-weight:900;font-size:46px;background:var(--ink);color:var(--bg);padding:2px 16px;border-radius:8px;animation:flip 2s infinite" data-cd="1">3</div></div>`,
  graph: () => `<svg viewBox="0 0 128 150" style="position:absolute;inset:0"><path d="M14 75 H116 M20 20 V130" stroke="var(--mute)" stroke-width="2"/><path d="M20 75 C35 20 50 20 64 75 S95 130 112 75" fill="none" stroke="var(--acc)" stroke-width="4" style="--L:200;stroke-dasharray:200;animation:draw 3s infinite"/><text x="70" y="40" font-size="13" fill="var(--ink)" font-style="italic" style="animation:fade 3s infinite both">sin x</text></svg>`,

  // 클릭·반응
  popin: () => `<div class="c"><div style="width:78px;height:52px;border-radius:12px;background:var(--card);border:1.5px solid var(--ink);box-shadow:0 6px 0 var(--soft);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;animation:popUp 3s infinite both">완료!</div></div>`,
  rows: () => `<div style="position:absolute;inset:22px 10px;border:1.5px solid var(--ink);border-radius:8px;overflow:hidden;background:var(--card)">${[["단계", "상태"], ["기획", "끝"], ["촬영", "끝"], ["편집", "중"]].map(([a, b], i) => `<div style="display:flex;justify-content:space-between;font-size:11px;font-weight:${i ? 600 : 800};padding:6px 8px;border-bottom:1px solid var(--line);${i ? `animation:slideIn 3.4s ${i * .2}s infinite both` : "background:var(--soft)"}"><span>${a}</span><span style="${b === "중" ? "color:var(--acc)" : ""}">${b}</span></div>`).join("")}</div>`,
  cursor: () => `<div style="position:absolute;inset:18px 12px;border:1.5px solid var(--ink);border-radius:10px;background:var(--card);padding:10px 8px">${dots(3, i => `<div style="display:flex;gap:6px;align-items:center;margin-bottom:10px;font-size:10.5px;font-weight:700"><i style="width:13px;height:13px;border:2px solid var(--ink);border-radius:3px;position:relative;flex:none">${i === 1 ? `<b style="position:absolute;inset:-2px;border-radius:3px;background:var(--acc);animation:chk1 3s infinite both"></b>` : ""}</i>할 일 ${i + 1}</div>`)}</div><span class="cur" style="offset-path:path('M104 130 L27 60');animation:mv 3s ease-in-out infinite">${CUR}</span>`,
  checklist: () => `<div style="position:absolute;inset:22px 14px">${["대본", "녹음", "장면", "렌더"].map((t, i) => `<div style="display:flex;gap:8px;align-items:center;font-weight:700;font-size:13px;margin-bottom:10px"><i style="width:16px;height:16px;border-radius:8px;border:2px solid var(--ink);position:relative;flex:none"><b style="position:absolute;inset:-2px;border-radius:8px;background:var(--acc);color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;animation:pop 3.4s ${i * .4}s infinite both">✓</b></i>${t}</div>`).join("")}</div>`,
  spin2check: () => `<div style="position:absolute;inset:34px 14px">${["파일 읽기", "정리", "저장"].map((t, i) => `<div style="display:flex;gap:8px;align-items:center;font-weight:700;font-size:12px;margin-bottom:12px"><i style="width:16px;height:16px;position:relative;flex:none"><i style="position:absolute;inset:0;border:2px solid var(--mute);border-top-color:var(--acc);border-radius:50%;animation:spin .7s linear infinite,spOff 3.6s ${i * .4}s infinite both"></i><b style="position:absolute;inset:0;border-radius:50%;background:var(--acc);color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;animation:chkOn 3.6s ${i * .4}s infinite both">✓</b></i>${t}</div>`).join("")}</div>`,
  shake: () => `<div style="position:absolute;inset:40px 12px;display:flex;flex-direction:column;gap:10px">${[["이메일@", 1], ["비밀번호", 0]].map(([t, bad]) => `<div style="border:2px solid var(--ink);border-radius:8px;padding:6px 8px;font-size:11px;font-weight:700;background:var(--card);display:flex;justify-content:space-between;${bad ? "animation:shake 3s infinite" : ""}">${t}${bad ? "" : `<b style="animation:pop 3s .3s infinite both">✓</b>`}</div>`).join("")}</div>`,
  drag: () => `<div style="position:absolute;inset:18px 8px;display:grid;grid-template-columns:1fr 1fr;gap:6px">${["할 일", "완료"].map(t => `<div style="border:1.5px dashed var(--mute);border-radius:8px;padding:5px;font-size:9px;font-weight:800;color:var(--sub)">${t}</div>`).join("")}</div><div style="position:absolute;left:13px;top:40px;width:47px;height:24px;border-radius:6px;background:var(--acc);box-shadow:0 4px 8px rgba(0,0,0,.15);z-index:2;animation:drag 3.4s infinite"></div><div style="position:absolute;left:13px;top:72px;width:47px;height:24px;border-radius:6px;background:var(--ink);animation:fillUp 3.4s infinite"></div><span class="cur" style="left:40px;top:52px;animation:drag 3.4s infinite">${CUR}</span>`,
  toast: () => `<div style="position:absolute;right:12px;top:16px;width:22px;height:22px;border-radius:6px;border:2px solid var(--ink)"><b style="position:absolute;right:-7px;top:-7px;width:13px;height:13px;border-radius:7px;background:var(--acc);color:#fff;font-size:8px;display:flex;align-items:center;justify-content:center;animation:pop 3.4s 1.2s infinite both">1</b></div><div class="c"><div style="background:var(--ink);color:var(--bg);font-weight:800;font-size:12px;padding:6px 16px;border-radius:8px;animation:press 3.4s infinite">저장</div></div><div style="position:absolute;left:10px;right:10px;bottom:14px;background:var(--card);border:1.5px solid var(--ink);border-radius:8px;padding:5px 8px;font-size:10px;font-weight:700;animation:toastK 3.4s infinite both">✓ 저장했어요</div>`,
  toggle: () => `<div class="c"><div style="width:62px;height:34px;border-radius:17px;position:relative;animation:tgbg 2s steps(1) infinite"><i style="position:absolute;top:3px;left:3px;width:28px;height:28px;border-radius:14px;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.25);animation:tg 2s cubic-bezier(.34,1.56,.64,1) infinite"></i></div></div>`,
  stamp: () => `<div class="c" style="flex-direction:column"><div style="position:relative;font-weight:800;font-size:16px">대충 만든 초안<i style="position:absolute;left:-4px;right:-4px;top:50%;height:4px;background:var(--acc);transform-origin:left;animation:strike 3s infinite both"></i></div><div style="margin-top:16px;border:3px solid var(--acc);color:var(--acc);font-weight:900;font-size:18px;padding:3px 12px;border-radius:6px;animation:slam 3s infinite both">최종</div></div>`,
  handcircle: () => `<div class="c"><b style="font-size:17px">조회수 12만</b></div><svg viewBox="0 0 128 150" style="position:absolute;inset:0"><path d="M20 80 C12 60 58 54 100 62 C124 68 118 94 80 96 C44 99 12 92 24 68" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" style="--L:300;stroke-dasharray:300;animation:draw 3s infinite"/></svg>`,
  morph: () => `<div class="c"><div style="background:var(--ink);color:var(--bg);display:flex;align-items:center;justify-content:center;font-size:18px;animation:morph 3s infinite both">▶</div></div>`,
  dropslot: () => `<div style="position:absolute;inset:24px 14px;display:flex;flex-direction:column;gap:9px">${["제목", "사진", "버튼"].map((t, i) => `<div style="height:28px;border:1.5px dashed var(--mute);border-radius:7px;position:relative"><b style="position:absolute;inset:-1.5px;border-radius:7px;background:${i === 1 ? "var(--acc)" : "var(--ink)"};color:${i === 1 ? "#fff" : "var(--bg)"};font-size:10px;display:flex;align-items:center;padding-left:8px;animation:slotIn 3.4s ${.4 + i * .35}s infinite both">${t}</b></div>`).join("")}</div>`,
  follow: () => `<div style="position:absolute;inset:26px 12px;border:1.5px solid var(--ink);border-radius:10px;background:var(--card);padding:10px;text-align:center"><i style="display:block;width:30px;height:30px;border-radius:15px;background:var(--soft);margin:0 auto 6px;border:2px solid var(--acc)"></i><i style="display:block;height:6px;width:60%;margin:0 auto 10px;border-radius:3px;background:var(--mute)"></i><div style="position:relative;height:22px;border-radius:6px;font-size:10px;font-weight:800;animation:fol 3.4s infinite"><span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;animation:folA 3.4s infinite">팔로우</span><span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;animation:folB 3.4s infinite">팔로잉 ✓</span></div></div><span class="cur" style="offset-path:path('M112 146 L68 100');animation:mv 3.4s ease-in-out infinite">${CUR}</span>`,
  commentdm: () => `<div style="position:absolute;inset:14px 9px;display:flex;flex-direction:column;gap:6px"><div style="border:1.5px solid var(--ink);border-radius:14px;padding:4px 9px;font-size:10px;font-weight:700;background:var(--card);height:22px;display:flex;align-items:center"><span style="white-space:nowrap;overflow:hidden;width:0;--w:2.2em;animation:typeE 3.8s steps(2) infinite">자료</span></div><span style="align-self:flex-start;font-size:9px;font-weight:800;background:var(--ink);color:var(--bg);padding:2px 8px;border-radius:9px;animation:pop 3.8s .6s infinite both">댓글 등록</span><div style="margin-top:6px;font-size:8.5px;color:var(--sub);font-weight:700;animation:fade 3.8s .9s infinite both">DM 자동 답장</div><div style="align-self:flex-end;background:var(--soft);border-radius:10px 10px 2px 10px;padding:6px;display:flex;flex-direction:column;gap:4px;animation:pop 3.8s 1.2s infinite both">${["가이드.pdf", "체크리스트.pdf"].map(f => `<span style="font-size:8.5px;font-weight:800;background:var(--card);border-radius:5px;padding:2px 6px">${f}</span>`).join("")}</div></div>`,
  stepbadge: () => `<div class="c" style="flex-direction:column;gap:14px"><div style="height:24px;overflow:hidden;border-radius:12px;background:var(--ink);color:var(--bg);font-size:11px;font-weight:800;padding:0 12px"><div style="animation:stepK 3.6s infinite">${["1일차 오전", "1일차 오후", "2일차 오전"].map(t => `<div style="height:24px;line-height:24px">${t}</div>`).join("")}</div></div><div style="display:flex;gap:6px"><i style="width:9px;height:9px;border-radius:5px;background:var(--acc)"></i><i style="width:9px;height:9px;border-radius:5px;animation:d1 3.6s infinite"></i><i style="width:9px;height:9px;border-radius:5px;animation:d2 3.6s infinite"></i></div></div>`,
  logolink: () => `<div class="c"><div style="display:flex;align-items:center"><b style="width:30px;height:30px;border-radius:9px;background:var(--ink);color:var(--bg);display:flex;align-items:center;justify-content:center">A</b><div style="width:36px;height:2px;position:relative"><i style="position:absolute;inset:0;background:var(--ink);transform-origin:left;animation:strike 3.4s infinite both"></i><i style="position:absolute;top:-2px;width:6px;height:6px;border-radius:3px;background:var(--acc);animation:dotRun 1.1s linear infinite,fade 3.4s infinite both"></i></div><b style="width:30px;height:30px;border-radius:9px;background:var(--acc);color:#fff;display:flex;align-items:center;justify-content:center">B</b></div></div><div style="position:absolute;left:0;right:0;bottom:32px;text-align:center"><span style="display:inline-block;font-size:10px;font-weight:800;background:var(--soft);color:var(--acc);padding:3px 9px;border-radius:10px;animation:pop 3.4s .9s infinite both">연결됨</span></div>`,

  // 화면 목업
  window: () => `<div style="position:absolute;inset:0;background:linear-gradient(160deg,var(--peach),var(--plum))"></div><div style="position:absolute;left:12px;right:12px;top:34px;height:72px;border-radius:8px;background:var(--card);box-shadow:0 10px 20px rgba(0,0,0,.25);overflow:hidden;animation:pop 3s infinite both">${winTop}<div style="padding:7px">${skelBars(3)}</div></div><span class="cur" style="offset-path:path('M112 146 L66 84');animation:mv 3s ease-in-out infinite">${CUR}</span>`,
  skel: () => `<div style="position:absolute;inset:16px 10px;border:1.5px solid var(--ink);border-radius:8px;background:var(--card);overflow:hidden">${winTop}<div style="padding:8px">${[["60%", "var(--acc)", 10], ["90%", "", 6], ["75%", "", 6], ["85%", "", 6]].map(([w, c, h], i) => `<i style="display:block;height:${h}px;margin-bottom:7px;border-radius:3px;width:${w};background:${c || "var(--mute)"};animation:shimmer 1.8s ${i * .15}s infinite"></i>`).join("")}<div style="display:flex;gap:5px;margin-top:10px">${dots(2, () => `<i style="flex:1;height:32px;border-radius:5px;background:var(--soft);animation:shimmer 1.8s .4s infinite"></i>`)}</div></div></div>`,
  browser25: () => `<div style="position:absolute;inset:0;perspective:300px"><div style="position:absolute;inset:26px 12px;border:1.5px solid var(--ink);border-radius:8px;background:var(--card);overflow:hidden;animation:b25 4s ease-in-out infinite">${winTop}<div style="padding:7px">${skelBars(3)}<i style="display:block;width:40px;height:14px;border-radius:4px;background:var(--acc);margin-top:6px"></i></div></div></div>`,
  beforeafter: () => `<div style="position:absolute;inset:0;background:repeating-linear-gradient(45deg,var(--mute) 0 6px,var(--stage) 6px 12px)"><b style="position:absolute;left:8px;bottom:8px;font-size:10px">전</b></div><div style="position:absolute;inset:0;background:linear-gradient(160deg,var(--soft),var(--peach));animation:ba 3.6s ease-in-out infinite"><b style="position:absolute;right:8px;bottom:8px;font-size:10px">후</b></div><div style="position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:var(--ink);animation:hb 3.6s ease-in-out infinite"><i style="position:absolute;top:50%;left:-8px;width:18px;height:18px;margin-top:-9px;border-radius:9px;background:var(--card);border:2px solid var(--ink)"></i></div>`,
  shrink: () => `<div style="position:absolute;inset:14px 10px;border:1.5px solid var(--ink);border-radius:8px;background:var(--card);overflow:hidden;transform-origin:100% 100%;animation:shrinkK 3.6s ease-in-out infinite">${winTop}<div style="padding:8px">${skelBars(4)}</div></div>`,
  adv: () => `<div style="position:absolute;inset:12px;display:grid;grid-template-columns:1fr 1fr;gap:5px">${["var(--soft)", "var(--peach)", "var(--mute)", "var(--card)"].map((c, i) => `<div style="background:${c};border:2px solid var(--ink);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;animation:pop 3s ${i * .2}s infinite both">버전 ${String.fromCharCode(65 + i)}</div>`).join("")}</div>`,
  filechip: () => `<div class="c" style="flex-direction:column;gap:6px"><div style="display:flex;align-items:center;gap:6px;border:1.5px solid var(--ink);background:var(--card);border-radius:8px;padding:6px 9px;font-size:11px;font-weight:800;animation:dropIn 3s infinite both"><i style="width:14px;height:17px;border-radius:2px;background:var(--acc);clip-path:polygon(0 0,70% 0,100% 30%,100% 100%,0 100%)"></i>결과.pdf</div><i style="width:84px;height:3px;border-radius:2px;background:var(--mute)"></i></div>`,
  glass: () => `<div style="position:absolute;inset:-40%;background:radial-gradient(circle at 30% 30%,var(--apricot),transparent 45%),radial-gradient(circle at 70% 70%,var(--acc),transparent 45%),var(--soft);animation:mesh 5s ease-in-out infinite"></div><div class="c"><div style="width:96px;height:64px;border-radius:14px;background:rgba(255,255,255,.28);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.6);box-shadow:inset 0 1px 0 rgba(255,255,255,.8)"></div></div>`,
  tilt: () => `<div class="c"><div style="width:90px;height:76px;border-radius:10px;border:1.5px solid var(--ink);background:var(--card);padding:9px;box-shadow:0 8px 16px rgba(0,0,0,.12);animation:tilt 3.4s infinite both">${skelBars(3)}</div></div>`,
  brutal: () => `<div class="c"><div style="width:86px;padding:10px;border:2px solid var(--ink);border-radius:6px;background:var(--soft);font-size:12px;font-weight:900;animation:brut 2.6s infinite">핵심 3줄<i style="display:block;height:5px;margin-top:6px;width:80%;background:var(--ink)"></i><i style="display:block;height:5px;margin-top:4px;width:60%;background:var(--ink)"></i></div></div>`,
  term: () => `<div style="position:absolute;inset:18px 8px;background:var(--night);border-radius:8px;padding:8px;font-family:ui-monospace,Consolas,monospace;font-size:10px;color:#E9DDE5"><div style="display:flex;gap:3px;margin-bottom:10px">${dots(3, () => `<i style="width:6px;height:6px;border-radius:3px;background:#5A4A57"></i>`)}</div><div style="white-space:nowrap;overflow:hidden;width:0;animation:typeW 3s steps(16) infinite">$ claude "영상 만들어"</div><div style="color:var(--glow);margin-top:4px;animation:fade 3s 1.5s infinite both">✓ done</div></div>`,
  chat: () => `<div style="position:absolute;inset:14px 10px;display:flex;flex-direction:column;gap:6px;font-size:11px">${[["오늘 뭐해?", 0], ["영상 만들어", 1], ["코드로?", 0], ["응 5분 컷", 1]].map(([t, me], i) => `<div style="align-self:${me ? "flex-end" : "flex-start"};background:${me ? "var(--acc)" : "var(--mute)"};color:${me ? "#fff" : "var(--ink)"};padding:4px 9px;border-radius:12px;animation:pop 4s ${i * .45}s infinite both">${t}</div>`).join("")}</div>`,
  build: () => `<div style="position:absolute;left:9px;top:22px;width:56px">${["대본", "장면", "자막"].map((t, i) => `<div style="display:flex;align-items:center;gap:4px;font-size:9.5px;font-weight:700;margin-bottom:9px"><i style="width:11px;height:11px;border-radius:6px;border:1.5px solid var(--ink);position:relative;flex:none"><b style="position:absolute;inset:-1.5px;border-radius:6px;background:var(--acc);animation:pop 4s ${i * .8}s infinite both"></b></i>${t}</div>`).join("")}</div><div style="position:absolute;right:10px;top:16px;width:46px;height:86px;border:2px solid var(--ink);border-radius:9px;padding:7px 5px;overflow:hidden">${dots(4, i => `<i style="display:block;height:8px;margin-bottom:7px;border-radius:2px;background:${i === 0 ? "var(--acc)" : "var(--mute)"};transform-origin:left;animation:fillX 4s ${i * .6}s infinite both"></i>`)}</div><div style="position:absolute;left:9px;right:10px;bottom:20px;height:8px;border-radius:4px;background:var(--mute);overflow:hidden"><i style="display:block;height:100%;background:var(--ink);transform-origin:left;animation:fill 4s linear infinite both"></i></div>`,
  chapter: () => `<div style="position:absolute;left:10px;right:10px;top:18px;display:flex;gap:4px">${dots(3, i => `<i style="flex:1;height:5px;border-radius:3px;background:var(--mute);overflow:hidden"><b style="display:block;height:100%;background:var(--acc);transform-origin:left;animation:seg${i} 4.5s linear infinite"></b></i>`)}</div><div style="position:absolute;left:10px;top:30px;height:14px;overflow:hidden;font-size:10px;font-weight:800"><div style="animation:chapK 4.5s infinite">${["1/3 준비", "2/3 실행", "3/3 정리"].map(t => `<div style="height:14px;line-height:14px">${t}</div>`).join("")}</div></div><div style="position:absolute;inset:56px 12px 16px;border-radius:8px;background:var(--card);border:1.5px solid var(--line);padding:9px">${skelBars(3)}</div>`,
  facesplit: () => `<div style="position:absolute;inset:0;background:var(--plum)"></div><div style="position:absolute;left:0;right:0;top:0;height:58%;background:var(--card);border-radius:0 0 18px 18px;padding:16px 12px">${dots(3, i => `<i style="display:block;height:7px;margin-bottom:8px;border-radius:3px;background:${i ? "var(--mute)" : "var(--acc)"};transform-origin:left;animation:fillX 3s ${i * .2}s infinite both;width:${85 - i * 15}%"></i>`)}</div><div style="position:absolute;left:50%;bottom:0;margin-left:-24px;width:48px;height:32px;border-radius:24px 24px 0 0;background:var(--apricot)"></div><div style="position:absolute;left:50%;bottom:28px;margin-left:-14px;width:28px;height:28px;border-radius:14px;background:var(--apricot);animation:bob 1.2s ease-in-out infinite alternate"></div>`,

  // 전환·편집
  halftone: () => `<div style="position:absolute;inset:0;animation:swapHT 3.6s infinite"></div><div style="position:absolute;inset:-6px;display:grid;grid-template-columns:repeat(8,1fr)">${dots(80, i => { const x = i % 8, y = Math.floor(i / 8); return `<i style="aspect-ratio:1;border-radius:50%;background:var(--acc);transform:scale(0);animation:ht 3.6s ${(x + y) * .03}s infinite"></i>`; })}</div>`,
  leak: () => `<div style="position:absolute;inset:0;animation:sw2 4.8s infinite"></div><div class="c"><b style="font-size:15px">컷 전환</b></div><div style="position:absolute;top:-30%;bottom:-30%;left:20%;width:60px;background:linear-gradient(90deg,transparent,var(--glow),#fff,var(--glow),transparent);filter:blur(8px);opacity:.9;animation:leak 2.4s ease-in-out infinite"></div>`,
  flash: () => `<div style="position:absolute;inset:0;animation:sw2 4.8s infinite"></div><div class="c"><b style="font-size:26px">컷!</b></div><div style="position:absolute;inset:0;background:#fff;animation:fl 2.4s infinite"></div>`,
  ptrans: () => `<div style="position:absolute;inset:0;background:var(--soft);display:flex;align-items:center;justify-content:center;font-weight:800">장면 A</div><div style="position:absolute;inset:0;background:var(--ink);color:var(--bg);display:flex;align-items:center;justify-content:center;font-weight:800;animation:wipeH 3s infinite">장면 B</div>`,
  freeze: () => `<div style="position:absolute;inset:0;animation:frz 3.6s infinite"><div style="position:absolute;inset:0;background:linear-gradient(160deg,var(--apricot),var(--acc))"></div><div style="position:absolute;left:50%;bottom:0;margin-left:-28px;width:56px;height:62px;border-radius:28px 28px 0 0;background:#6B4766;animation:outl 3.6s infinite"></div><div style="position:absolute;left:50%;bottom:56px;margin-left:-16px;width:32px;height:34px;border-radius:17px;background:#6B4766;animation:outl 3.6s infinite"></div></div><div style="position:absolute;left:10px;top:28px;background:var(--card);border:1.5px solid var(--ink);font-size:10px;font-weight:800;padding:3px 8px;border-radius:6px;animation:tagK 3.6s infinite both">이 사람!</div>`,
  beat: () => `<div style="position:absolute;inset:0;animation:cut 2.4s steps(1) infinite"></div><div style="position:absolute;left:10px;right:10px;bottom:12px;height:28px;display:flex;gap:3px;align-items:flex-end">${dots(14, i => `<i style="flex:1;height:100%;background:${i % 5 ? "var(--ink)" : "var(--acc)"};transform-origin:bottom;animation:bump .6s ${i * .04}s infinite"></i>`)}</div>`,
  kenburns: () => `<div style="position:absolute;inset:0;background:linear-gradient(140deg,var(--apricot),var(--acc) 50%,#6B4766);animation:zoom 4s ease-in-out infinite alternate"></div><div style="position:absolute;left:8px;bottom:10px;color:#fff;font-size:11px;font-weight:700">2026.11 · 제주</div>`,
  dolly: () => `<div style="position:absolute;inset:0;perspective:120px;background:var(--night)"><div style="position:absolute;left:-50%;right:-50%;top:50%;height:200%;transform:rotateX(70deg);background-image:linear-gradient(var(--glow) 1px,transparent 1px),linear-gradient(90deg,var(--glow) 1px,transparent 1px);background-size:20px 20px;animation:dolly 1.5s linear infinite"></div></div>`,
  autocut: () => `<div style="position:absolute;inset:40px 8px;display:flex;align-items:center;gap:1px">${dots(32, i => { const silent = (i > 9 && i < 15) || (i > 22 && i < 27); return `<i style="flex:1;height:${silent ? 6 : 20 + Math.abs(Math.sin(i * 1.3)) * 40}px;background:${silent ? "var(--acc)" : "var(--ink)"};${silent ? "animation:fade 3s infinite reverse both" : ""}"></i>`; })}</div><div style="position:absolute;left:0;right:0;bottom:22px;text-align:center;font-size:10px;font-weight:700;color:var(--acc)">무음 구간 ✂</div>`,
  short: () => `<div class="c"><div style="width:76px;height:132px;border:3px solid var(--ink);border-radius:14px;position:relative;overflow:hidden;background:var(--card)"><b style="position:absolute;top:34px;left:6px;right:6px;font-size:13px;text-align:center;animation:pop 2.4s infinite both">이거 몰랐죠?</b><i style="position:absolute;left:0;bottom:0;height:4px;background:var(--acc);animation:typeW 3s linear infinite"></i></div></div>`,

  // 배경·질감
  mesh: () => `<div style="position:absolute;inset:-40%;background:radial-gradient(circle at 30% 30%,var(--acc),transparent 45%),radial-gradient(circle at 70% 60%,#6B4766,transparent 45%),radial-gradient(circle at 40% 80%,var(--apricot),transparent 45%),var(--night);animation:mesh 6s ease-in-out infinite"></div>`,
  aurora: () => `<div class="night"></div>${[["var(--glow)", -30, 10, 0], ["var(--lilac)", 30, 50, 1.5], ["var(--apricot)", -10, 90, 3]].map(([c, x, y, d]) => `<i style="position:absolute;width:120px;height:70px;border-radius:50%;left:${x}px;top:${y}px;background:${c};filter:blur(22px);opacity:.75;animation:float 5s ${d}s ease-in-out infinite alternate"></i>`).join("")}`,
  orbs: () => `<div style="position:absolute;inset:0;background:var(--soft)"></div>${[[18, 26, 40, 0], [70, 50, 54, 1], [30, 96, 34, 2], [84, 110, 26, .5]].map(([x, y, s, d]) => `<i style="position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff,var(--glow) 60%,transparent 72%);filter:blur(2px);animation:float ${3 + d}s ${d}s ease-in-out infinite alternate"></i>`).join("")}`,
  sparkles: () => `<div class="night"></div>${[[20, 30, 14, 0], [80, 22, 10, .6], [56, 70, 20, 1.2], [26, 104, 11, .3], [96, 96, 15, .9], [70, 128, 9, 1.5]].map(([x, y, s, d]) => `<span style="position:absolute;left:${x}px;top:${y}px;font-size:${s}px;line-height:1;color:${d > .8 ? "var(--glow)" : "#fff"};animation:twinkle 1.8s ${d}s ease-in-out infinite">✦</span>`).join("")}`,
  grain: () => `<div style="position:absolute;inset:0;background:linear-gradient(160deg,var(--soft),var(--apricot))"></div><div class="noise"></div><div class="c"><b style="font-size:16px;color:#3B2A36">질감</b></div>`,
  grid: () => `<div style="position:absolute;inset:0;background-image:linear-gradient(var(--mute) 1px,transparent 1px),linear-gradient(90deg,var(--mute) 1px,transparent 1px);background-size:42.6px 50px"></div><i style="position:absolute;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:8px;background:var(--acc);offset-path:path('M42 50 L85 50 L85 100 L42 100 Z');offset-rotate:0deg;animation:flow 5s steps(4) infinite"></i>`,
  leaf: () => `<div style="position:absolute;inset:0;background:var(--stage)"></div>${[[-10, -20, 80, 30, 0], [50, -30, 90, 26, .8], [20, 40, 70, 22, 1.6], [70, 60, 60, 20, .4]].map(([x, y, w, h, d]) => `<i style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:50%;background:#6B4766;opacity:.18;filter:blur(6px);transform-origin:0 0;animation:sway 3s ${d}s ease-in-out infinite alternate"></i>`).join("")}`,
  spotlight: () => `<div class="night"></div><div style="position:absolute;left:50%;top:-10px;width:130px;height:170px;margin-left:-65px;background:linear-gradient(rgba(255,235,242,.6),rgba(255,235,242,0) 85%);clip-path:polygon(42% 0,58% 0,100% 100%,0 100%);filter:blur(3px);animation:beam 2.4s ease-in-out infinite alternate"></div><i style="position:absolute;left:24px;right:24px;bottom:12px;height:16px;border-radius:50%;background:rgba(255,220,232,.35);filter:blur(4px)"></i>${dots(10, i => `<i style="position:absolute;left:${44 + (i * 37) % 44}px;top:${60 + (i * 23) % 70}px;width:2px;height:2px;border-radius:1px;background:#fff;animation:dust ${2 + i % 3}s ${i * .25}s linear infinite"></i>`)}`,
  color: () => `<div style="position:absolute;inset:0;background:linear-gradient(90deg in oklch,var(--soft),var(--apricot),var(--acc),#6B4766,var(--soft));background-size:400% 100%;animation:pan 6s ease-in-out infinite alternate"></div>`,
  genart: () => `<div style="position:absolute;inset:0;background:var(--stage)"></div><svg viewBox="0 0 128 150" style="position:absolute;inset:0">${dots(7, i => `<path d="M-10 ${20 + i * 18} C30 ${i * 18} 60 ${40 + i * 18} 140 ${10 + i * 18}" fill="none" stroke="${i % 3 ? "var(--acc)" : "var(--plum)"}" stroke-width="${1.5 + (i % 2)}" stroke-dasharray="6 10" stroke-linecap="round" opacity=".8" style="animation:dash ${1.6 + i * .2}s linear infinite"/>`)}</svg>`,

  // 3D·빛·입자
  cube: () => `<div class="c" style="perspective:300px"><div style="width:50px;height:50px;position:relative;transform-style:preserve-3d;animation:cube 4s linear infinite">${["", "rotateY(90deg)", "rotateY(180deg)", "rotateY(-90deg)", "rotateX(90deg)", "rotateX(-90deg)"].map((r, i) => `<i style="position:absolute;inset:0;border:2px solid var(--ink);background:${i % 2 ? "var(--soft)" : "var(--peach)"};transform:${r} translateZ(25px)"></i>`).join("")}</div></div>`,
  text3d: () => `<div class="night"></div><div class="c" style="perspective:300px"><b style="font-size:42px;font-weight:900;color:var(--apricot);text-shadow:1px 1px 0 #C25B7E,2px 2px 0 #C25B7E,3px 3px 0 #A44A69,4px 4px 0 #A44A69,5px 5px 0 #7E3550,6px 6px 10px rgba(0,0,0,.5);animation:swayY 3s ease-in-out infinite alternate">3D</b></div>`,
  chrome: () => `<div class="night"></div><div class="c"><i style="width:66px;height:66px;border-radius:50%;background:radial-gradient(circle at 30% 30%,#fff 0,#F6DDE7 12%,#9C7A8E 40%,#3A2A36 70%,#F09BBB 100%);background-size:160% 160%;animation:chromeK 3s ease-in-out infinite alternate;box-shadow:0 10px 24px rgba(0,0,0,.5)"></i></div>`,
  bloom: () => `<div class="c" style="background:var(--night)"><i style="width:34px;height:34px;border-radius:17px;background:#FFE3EE;box-shadow:0 0 20px 8px var(--glow),0 0 50px 20px rgba(240,155,187,.5);animation:glow 2.4s ease-in-out infinite"></i></div>`,
  wave: () => `<div style="position:absolute;inset:0;background:var(--night);display:flex;align-items:center;gap:2px;padding:0 8px">${dots(22, i => `<i style="flex:1;height:70%;background:linear-gradient(#6B4766,var(--glow));border-radius:2px;transform-origin:center;animation:bump 1.4s ${i * .07}s ease-in-out infinite"></i>`)}</div>`,
  glitch: () => `<div class="c" style="background:var(--night)"><b style="position:relative;font-size:26px;color:#fff;animation:jit .18s steps(2) infinite">GLITCH<span style="position:absolute;inset:0;color:var(--glow);mix-blend-mode:screen;transform:translateX(-2px);clip-path:inset(20% 0 45% 0)">GLITCH</span><span style="position:absolute;inset:0;color:var(--lilac);mix-blend-mode:screen;transform:translateX(2px);clip-path:inset(55% 0 10% 0)">GLITCH</span></b></div>`,
  burst: () => `<div class="c">${dots(18, i => `<i style="position:absolute;width:6px;height:6px;border-radius:${i % 2 ? 3 : 1}px;background:${["var(--acc)", "var(--apricot)", "var(--plum)"][i % 3]};--x:${Math.cos(i / 18 * 6.28) * 58}px;--y:${Math.sin(i / 18 * 6.28) * 58}px;animation:burst 2s ${(i % 3) * .05}s ease-out infinite"></i>`)}</div>`,
  ascii: () => `<div class="c" style="background:var(--night);color:var(--glow);font-family:ui-monospace,Consolas,monospace;font-size:11px;line-height:1.05;white-space:pre;padding:8px" data-ascii="1"></div>`,

  // 로고·오프닝
  logo: () => `<svg viewBox="0 0 128 150" style="position:absolute;inset:0"><circle cx="64" cy="70" r="34" fill="none" stroke="var(--ink)" stroke-width="5" style="--L:214;stroke-dasharray:214;animation:draw 3s infinite"/><path d="M50 82 L64 52 L78 82" fill="none" stroke="var(--acc)" stroke-width="6" stroke-linecap="round" style="--L:70;stroke-dasharray:70;animation:draw 3s .4s infinite"/></svg>`,
  vector: () => `<div class="c" style="gap:10px"><div style="display:grid;grid-template-columns:repeat(5,7px);gap:1px">${dots(25, i => `<i style="height:7px;background:${[0, 4, 20, 24].includes(i) ? "transparent" : "var(--ink)"}"></i>`)}</div><b>→</b><i style="width:38px;height:38px;border-radius:19px;background:var(--acc);animation:pop 3s .3s infinite both"></i></div>`,
  title3d: () => `<div style="position:absolute;inset:0;background:var(--night);perspective:200px"><div class="c" style="transform-style:preserve-3d;animation:t3d 4s ease-in-out infinite"><b style="font-size:24px;color:var(--glow);text-shadow:0 0 10px var(--glow),0 0 22px var(--glow)">OPEN</b></div></div>`,
  loopcover: () => `<div class="c" style="flex-direction:column;gap:8px"><div style="width:96px;height:64px;border-radius:8px;background:var(--soft);display:flex;align-items:center;justify-content:center"><i style="width:26px;height:26px;border:4px solid var(--acc);border-top-color:transparent;border-radius:50%;animation:spin 2s linear infinite"></i></div><b style="font-size:12px">한 요소만 무한 루프</b></div>`,

  // 영상 포맷
  explainer: () => `<div style="position:absolute;inset:0;display:flex;width:300%;animation:slides 6s infinite">${["① 문제", "② 방법", "③ 결과"].map((t, i) => `<div style="flex:1;display:flex;align-items:center;justify-content:center;font-weight:800;${i === 2 ? "color:var(--acc)" : ""}">${t}</div>`).join("")}</div>`,
  vox: () => `<div style="position:absolute;inset:0;background-image:radial-gradient(var(--mute) 1.2px,transparent 1.4px);background-size:7px 7px"></div><div class="c"><b style="background:var(--apricot);color:#1E1820;font-size:22px;padding:4px 8px;font-stretch:condensed;clip-path:polygon(0 4%,100% 0,97% 100%,3% 94%);animation:jit .25s steps(2) infinite">WHY?</b></div>`,
  whiteboard: () => `<div style="position:absolute;inset:0;background:#fff"></div><svg viewBox="0 0 128 150" style="position:absolute;inset:0"><path d="M20 100 Q40 40 64 80 T108 50" fill="none" stroke="#1E1820" stroke-width="3" stroke-linecap="round" style="--L:140;stroke-dasharray:140;animation:draw 3s infinite"/></svg><i style="position:absolute;width:5px;height:26px;margin:-26px 0 0 -2px;border-radius:2px;background:var(--acc);transform-origin:bottom;rotate:25deg;offset-path:path('M20 100 Q40 40 64 80 T108 50');offset-rotate:0deg;animation:flow 1.8s ease-in-out infinite alternate"></i>`,
  iso: () => `<div class="c">${[0, 1, 2].map(i => `<div style="position:absolute;width:44px;height:44px;transform:translateY(${20 - i * 22}px) rotateX(55deg) rotateZ(45deg);background:${i === 2 ? "var(--acc)" : "var(--ink)"};box-shadow:6px 6px 0 var(--mute);animation:pop 3s ${i * .3}s infinite both"></div>`).join("")}</div>`,
  map: () => `<svg viewBox="0 0 128 150" style="position:absolute;inset:0"><path d="M18 40 L50 28 L80 38 L110 30 L112 110 L80 120 L48 112 L16 120 Z" fill="var(--soft)" stroke="var(--ink)" stroke-width="2"/><path d="M34 98 Q60 40 96 60" fill="none" stroke="var(--acc)" stroke-width="3" stroke-dasharray="5 4"/><circle cx="96" cy="60" r="6" fill="var(--acc)" style="transform-origin:96px 60px;animation:pop 3s .9s infinite both"/><circle r="4" fill="var(--ink)" style="offset-path:path('M34 98 Q60 40 96 60');animation:flow 2.4s ease-in-out infinite"/></svg>`,
  collage: () => `<div style="position:absolute;inset:0;background:var(--stage)"></div>${[["var(--acc)", -8, 18, 14], ["#6B4766", 6, 46, 52], ["var(--apricot)", -3, 26, 90]].map(([c, r, x, y], i) => `<div style="position:absolute;left:${x}px;top:${y}px;width:64px;height:36px;background-color:${c};rotate:${r}deg;clip-path:polygon(2% 6%,98% 0,100% 92%,4% 100%);background-image:radial-gradient(rgba(0,0,0,.25) 1px,transparent 1.3px);background-size:5px 5px;animation:slideR 3.6s ${i * .25}s infinite both"></div>`).join("")}`,
  riso: () => `<div class="c" style="background:#F6F0EA"><b style="position:relative;font-size:32px;color:#E0668F;mix-blend-mode:multiply">72%<span style="position:absolute;left:3px;top:2px;color:#6B4766;mix-blend-mode:multiply;animation:jit .5s steps(2) infinite">72%</span></b></div>`,
  doodle: () => `<svg viewBox="0 0 128 150" style="position:absolute;inset:0"><path d="M30 95 q-8 -30 20 -38 q10 -22 32 -8 q26 -2 20 24 q14 20 -12 28 q-20 14 -36 4 q-26 6 -24 -10" fill="var(--soft)" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round" style="--L:300;stroke-dasharray:300;animation:draw 3s steps(12) infinite"/><circle cx="52" cy="80" r="3" fill="var(--ink)"/><circle cx="76" cy="80" r="3" fill="var(--ink)"/></svg>`,
  stars: () => `<div class="c" style="flex-direction:column;gap:8px;padding:10px"><div style="font-size:12px;font-weight:700;text-align:center;animation:fade 3s infinite both">"진짜 3배 빨라졌어요"</div><div style="display:flex;gap:2px;color:var(--acc);font-size:18px">${dots(5, i => `<span style="animation:pop 3s ${.2 + i * .12}s infinite both">★</span>`)}</div></div>`,
  price: () => `<div class="c" style="flex-direction:column;gap:6px"><div style="position:relative;font-size:15px;color:var(--sub)">₩39,000<i style="position:absolute;left:-3px;right:-3px;top:50%;height:3px;background:var(--acc);transform-origin:left;animation:strike 3s infinite both"></i></div><b style="font-size:26px;color:var(--acc);animation:pop 3s .4s infinite both">₩19,000</b><span style="font-size:10px;background:var(--ink);color:var(--bg);padding:1px 6px;border-radius:4px">-51%</span></div>`,
  wrapped: () => `<div class="c" style="background:linear-gradient(160deg,var(--acc),#3B2338);color:#fff;flex-direction:column"><div style="font-size:11px;opacity:.85">올해 가장 많이 한 일</div><b style="font-size:34px;animation:pop 3s infinite both">327</b><div style="font-size:11px">개의 영상</div></div>`,
  launch: () => `<div style="position:absolute;inset:16px 10px 40px;border:2px solid var(--ink);border-radius:8px;overflow:hidden;background:var(--card)"><div style="animation:zoom 4s ease-in-out infinite alternate;transform-origin:30% 30%;padding:8px">${dots(5, i => `<i style="display:block;height:6px;margin-bottom:6px;width:${90 - i * 12}%;background:${i ? "var(--mute)" : "var(--acc)"};border-radius:3px"></i>`)}</div></div><div style="position:absolute;left:10px;right:10px;bottom:14px;font-family:ui-monospace,Consolas,monospace;font-size:11px;white-space:nowrap;overflow:hidden;width:0;animation:typeW 3s steps(18) infinite">&gt; make a launch video</div>`,
  notch: () => `<div style="position:absolute;inset:0;background:linear-gradient(160deg,#6B4766,var(--apricot))"></div><div style="position:absolute;top:10px;left:50%;transform:translateX(-50%);height:16px;background:#000;border-radius:12px;animation:notch 3s infinite"></div>`,
  promo: () => `<div class="c" style="flex-direction:column;gap:8px"><b style="animation:fade 3s infinite both">이번 호 뭐 있어?</b><div style="display:flex;gap:4px">${dots(3, i => `<i style="width:28px;height:36px;background:var(--soft);border:2px solid var(--ink);border-radius:4px;animation:pop 3s ${.3 + i * .2}s infinite both"></i>`)}</div></div>`,
  broll: () => `<div style="position:absolute;inset:0;background:#3A2E39"></div>${person("#8A7488", 60)}<div style="position:absolute;top:22px;left:10px;right:10px;background:#fff;color:#1E1820;border-radius:6px;padding:5px;font-weight:800;font-size:13px;text-align:center;animation:slideR 3s infinite">3배 빨라짐</div>`,
  showdown: () => `<div style="position:absolute;inset:8px;display:flex;flex-direction:column;gap:4px">${["A", "B", "C"].map((t, i) => `<div style="flex:1;border-radius:5px;background:${["var(--soft)", "var(--peach)", "var(--mute)"][i]};display:flex;align-items:center;padding-left:8px;font-weight:800;font-size:12px;position:relative">AI ${t}<i style="position:absolute;width:12px;height:12px;border-radius:6px;background:var(--ink);animation:ease1 ${1 + i * .4}s ease-in-out infinite alternate"></i></div>`).join("")}</div>`,
  slides: () => `<div class="c" style="perspective:300px"><div style="width:104px;height:62px;border:2px solid var(--ink);border-radius:6px;background:var(--card);display:flex;align-items:center;justify-content:center;font-weight:800;animation:flip 3s infinite">슬라이드</div></div>`,

  // 소리
  sfxline: () => `<div style="position:absolute;left:8px;right:8px;top:72px;height:34px;display:flex;align-items:center;gap:1.5px">${dots(30, i => `<i style="flex:1;height:${8 + Math.abs(Math.sin(i * .9)) * 26}px;background:var(--mute);border-radius:1px"></i>`)}</div>${[22, 58, 94].map((x, i) => `<i style="position:absolute;left:${x}px;top:56px;width:4px;height:62px;border-radius:2px;background:var(--acc);animation:pinDrop 3s ${i * .35}s infinite both"></i>`).join("")}<div style="position:absolute;left:8px;bottom:16px;font-size:9.5px;font-weight:800;color:var(--sub)">효과음 큐 3개</div>`,
  music: () => `<div style="position:absolute;left:14px;right:14px;bottom:30px;height:46px;display:flex;gap:3px;align-items:flex-end">${dots(12, i => `<i style="flex:1;height:100%;background:${i % 4 ? "var(--ink)" : "var(--acc)"};border-radius:2px;transform-origin:bottom;animation:bump ${.6 + (i % 3) * .2}s ${i * .05}s ease-in-out infinite"></i>`)}</div>${[[34, 26, 0], [74, 34, .5]].map(([x, y, d]) => `<span style="position:absolute;left:${x}px;top:${y}px;font-size:22px;font-weight:900;color:var(--acc);animation:noteB 1.6s ${d}s ease-in-out infinite">♪</span>`).join("")}`,
  listen: () => `<div style="position:absolute;left:8px;right:8px;top:44px;height:44px;display:flex;align-items:center;gap:1.5px">${dots(30, i => `<i style="flex:1;height:${10 + Math.abs(Math.sin(i * 1.7)) * 30}px;background:var(--ink);border-radius:1px"></i>`)}<i style="position:absolute;top:-6px;bottom:-6px;width:2px;background:var(--acc);animation:scan 2.4s linear infinite"></i></div><div style="position:absolute;left:0;right:0;bottom:30px;text-align:center"><span style="display:inline-block;font-size:10px;font-weight:800;background:var(--soft);color:var(--acc);padding:3px 9px;border-radius:10px;animation:pop 2.4s 1.2s infinite both">✓ 튀는 곳 없음</span></div>`,

  // 기획·다듬기
  ref: () => `<div class="c" style="gap:6px"><div style="display:grid;grid-template-columns:repeat(2,18px);gap:3px">${dots(4, i => `<i style="height:26px;background:var(--mute);border-radius:3px;animation:shimmer 2s ${i * .2}s infinite"></i>`)}</div><b>→</b><div style="width:40px">${dots(4, i => `<i style="display:block;height:5px;margin:5px 0;background:${i ? "var(--ink)" : "var(--acc)"};width:0;animation:typeW 3s ${i * .2}s infinite"></i>`)}</div></div>`,
  reverse: () => `<div style="position:absolute;inset:14px 8px;display:flex;gap:6px">${["원본", "재현"].map((t, i) => `<div style="flex:1;border:2px solid var(--ink);border-radius:6px;display:flex;align-items:flex-end;justify-content:center;font-size:11px;font-weight:700;padding-bottom:4px;background:${i ? "var(--peach)" : "var(--soft)"}">${t}</div>`).join("")}<i style="position:absolute;top:0;bottom:0;width:2px;background:var(--acc);animation:scan 2s linear infinite alternate"></i></div>`,
  prompt: () => `<div style="position:absolute;inset:16px 12px;font-family:ui-monospace,Consolas,monospace;font-size:10px;line-height:1.7">${["1 기준", "2 규격", "3 규칙", "4 룩", "5 움직임", "6 금지", "7 점검", "8 장면"].map((t, i) => `<div style="white-space:nowrap;overflow:hidden;width:0;animation:typeW 4s ${i * .25}s infinite steps(8);${i === 4 ? "color:var(--acc);font-weight:700" : ""}">${t}</div>`).join("")}</div>`,
  brand: () => `<div class="c" style="flex-direction:column;gap:10px"><div style="display:flex;gap:5px">${["var(--ink)", "var(--acc)", "var(--soft)", "var(--apricot)"].map((c, i) => `<i style="width:20px;height:20px;border-radius:10px;background:${c};border:1px solid var(--line);animation:pop 3s ${i * .15}s infinite both"></i>`).join("")}</div><b style="font-size:24px">Aa</b><span style="font-size:10px;color:var(--sub)">motion.md</span></div>`,
  artdir: () => `<div style="position:absolute;inset:22px 10px">${[["빠름", ".6s"], ["보통", "1.2s"], ["느림", "2.2s"]].map(([t, d]) => `<div style="position:relative;height:36px;font-size:10px;font-weight:700">${t}<i style="position:absolute;top:16px;width:14px;height:14px;border-radius:7px;background:var(--acc);animation:ease1 ${d} ease-in-out infinite alternate"></i></div>`).join("")}</div>`,
  compose: () => `<div style="position:absolute;inset:0;background-image:linear-gradient(90deg,transparent 33%,var(--mute) 33%,var(--mute) calc(33% + 1px),transparent calc(33% + 1px),transparent 66%,var(--mute) 66%,var(--mute) calc(66% + 1px),transparent calc(66% + 1px)),linear-gradient(transparent 33%,var(--mute) 33%,var(--mute) calc(33% + 1px),transparent calc(33% + 1px),transparent 66%,var(--mute) 66%,var(--mute) calc(66% + 1px),transparent calc(66% + 1px))"></div><i style="position:absolute;left:66%;top:33%;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:11px;background:var(--acc);animation:pop 3s infinite both"></i><i style="position:absolute;left:10px;top:100px;width:40px;height:3px;background:var(--ink);transform-origin:left;animation:strike 3s .4s infinite both"></i>`,
  easing: () => `<div style="position:absolute;inset:32px 8px">${[["linear", "linear"], ["ease-out", "cubic-bezier(.16,1,.3,1)"]].map(([t, e]) => `<div style="position:relative;height:44px;font-size:10px;font-weight:700;border-bottom:1px dashed var(--mute)">${t}<i style="position:absolute;top:18px;width:18px;height:18px;border-radius:9px;background:${t === "linear" ? "var(--mute)" : "var(--acc)"};animation:ease1 2s ${e} infinite alternate"></i></div>`).join("")}</div>`,
  spring: () => `<div class="c" style="align-items:flex-end;padding-bottom:26px"><i style="width:34px;height:34px;border-radius:8px;background:var(--acc);animation:boing 2.4s infinite"></i></div><i style="position:absolute;left:20px;right:20px;bottom:24px;height:2px;background:var(--ink)"></i>`,
  vocab: () => `<div class="c" style="flex-direction:column;gap:8px"><span style="font-size:11px;color:var(--sub)">"그 통통 튀는 거"</span><b style="background:var(--ink);color:var(--bg);padding:4px 10px;border-radius:12px;animation:pop 2.6s infinite both">Pop in</b></div>`,
  find: () => `<div style="position:absolute;inset:16px 10px">${dots(4, i => `<div style="height:22px;border-radius:5px;background:var(--mute);margin-bottom:8px;position:relative">${i % 2 ? "" : `<b style="position:absolute;right:-2px;top:-8px;color:var(--acc);animation:pop 2.4s ${i * .3}s infinite both">✦</b>`}</div>`)}</div>`,
  review: () => `<div style="position:absolute;inset:24px 14px">${["이징 ✓", "길이 ✓", "퇴장 ✗", "겹침 ✓"].map((t, i) => `<div style="font-size:12.5px;font-weight:700;margin-bottom:8px;color:${t.includes("✗") ? "var(--acc)" : "var(--ink)"};animation:fade 3s ${i * .3}s infinite both">${t}</div>`).join("")}</div>`,
  remove: () => `<div class="c">${dots(6, i => `<i style="position:absolute;width:14px;height:14px;border-radius:4px;background:var(--mute);left:${15 + (i % 3) * 36}px;top:${40 + Math.floor(i / 3) * 40}px;animation:jit ${.2 + i * .05}s infinite,fade 3s infinite reverse"></i>`)}<b style="font-size:14px;animation:fade 3s infinite both">차분하게</b></div>`,
  perf: () => `<div class="c" style="flex-direction:column"><b style="font-size:30px" data-fps="1">60</b><span style="font-size:11px;color:var(--sub)">fps</span><div style="display:flex;gap:2px;align-items:flex-end;height:30px;margin-top:6px">${dots(16, i => `<i style="width:4px;height:${i === 9 ? 30 : 8 + (i % 3) * 3}px;background:${i === 9 ? "var(--acc)" : "var(--ink)"}"></i>`)}</div></div>`,
  reduce: () => `<div style="position:absolute;inset:26px 12px;font-size:11px;font-weight:700"><div style="margin-bottom:6px">움직임 줄이기 OFF</div><div style="position:relative;height:20px;border-bottom:1px dashed var(--mute)"><i style="position:absolute;width:16px;height:16px;border-radius:8px;background:var(--acc);animation:ease1 1.2s ease-in-out infinite alternate"></i></div><div style="margin:14px 0 6px">움직임 줄이기 ON</div><div style="position:relative;height:20px;border-bottom:1px dashed var(--mute)"><i style="position:absolute;width:16px;height:16px;border-radius:8px;background:var(--mute);left:50%"></i></div></div>`,
  polish: () => `<div class="c"><div style="width:90px;padding:10px;border-radius:8px;background:var(--card);animation:polish 3.6s infinite">${skelBars(3)}</div></div>`,

  // 도구·파일
  code: () => `<div style="position:absolute;inset:16px 10px;font-family:ui-monospace,Consolas,monospace;font-size:10px;line-height:1.7"><div>&lt;Composition</div><div style="padding-left:8px;color:var(--acc)">fps={30}</div><div>/&gt;</div><div style="margin-top:12px;height:8px;border:1.5px solid var(--ink);border-radius:4px;overflow:hidden"><i style="display:block;height:100%;background:var(--acc);animation:typeW 3s linear infinite"></i></div><div style="font-size:9px;margin-top:4px">render.mp4</div></div>`,
  hf: () => `<div style="position:absolute;inset:16px 10px;font-family:ui-monospace,Consolas,monospace;font-size:10px;line-height:1.7"><div>&lt;div</div><div style="padding-left:8px;color:var(--acc)">data-start="0"</div><div style="padding-left:8px;color:var(--acc)">data-dur="3"&gt;</div><div style="margin-top:10px;display:flex;gap:2px">${dots(5, i => `<i style="flex:${i % 2 ? 2 : 1};height:12px;border-radius:2px;background:${i === 2 ? "var(--acc)" : "var(--mute)"};animation:shimmer 2s ${i * .2}s infinite"></i>`)}</div><div style="position:relative;height:2px;margin-top:4px"><i style="position:absolute;top:-4px;width:2px;height:10px;background:var(--ink);animation:scan 3s linear infinite"></i></div></div>`,
  blocks: () => `<div style="position:absolute;inset:12px;display:grid;grid-template-columns:repeat(3,1fr);gap:5px">${dots(12, i => `<i style="border-radius:4px;background:${i % 4 ? "var(--mute)" : "var(--acc)"};animation:shimmer 2.4s ${i * .15}s infinite"></i>`)}</div>`,
  site: () => `<div style="position:absolute;inset:16px 10px;border:1.5px solid var(--ink);border-radius:8px;background:var(--card);overflow:hidden">${winTop}<div style="animation:scrl 4s ease-in-out infinite alternate">${dots(6, i => `<div style="height:40px;margin:6px 8px;border-radius:5px;background:${i === 2 ? "var(--acc)" : "var(--mute)"}"></div>`)}</div></div>`,
  scroll: () => `<div style="position:absolute;inset:0;overflow:hidden"><div style="animation:scrl 4s ease-in-out infinite alternate">${dots(6, i => `<div style="height:44px;margin:6px 10px;border-radius:6px;background:${i === 2 ? "var(--acc)" : "var(--mute)"}"></div>`)}</div></div>`,
  ae: () => `<div style="position:absolute;inset:26px 8px">${dots(3, r => `<div style="position:relative;height:30px;border-bottom:1px solid var(--mute)">${dots(3, k => `<i style="position:absolute;top:9px;left:${12 + k * 34 + r * 6}px;width:10px;height:10px;background:${k === 1 ? "var(--acc)" : "var(--ink)"};transform:rotate(45deg)"></i>`)}</div>`)}<i style="position:absolute;top:0;bottom:0;width:2px;background:var(--acc);animation:scan 2.5s linear infinite"></i></div>`,
  lottie: () => `<div class="c"><i style="width:40px;height:40px;background:var(--acc);animation:lot 2s ease-in-out infinite"></i></div>`,
  sig: () => `<svg viewBox="0 0 128 150" style="position:absolute;inset:0"><path d="M16 92 C26 60 34 58 36 76 C38 96 46 96 52 72 C56 58 62 60 62 78 C62 92 70 94 76 80 C80 70 86 66 90 78 C94 90 100 92 112 70" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" style="--L:260;stroke-dasharray:260;animation:draw 3s infinite"/><path d="M20 108 H108" stroke="var(--acc)" stroke-width="2" style="--L:90;stroke-dasharray:90;animation:draw 3s .6s infinite"/></svg>`,
  gif: () => `<div class="c" style="flex-direction:column;gap:8px"><b style="font-size:22px;border:3px solid var(--ink);border-radius:8px;padding:2px 10px">GIF</b><div style="display:flex;gap:2px;position:relative">${dots(6, () => `<i style="width:14px;height:18px;background:var(--soft);border:1.5px solid var(--ink)"></i>`)}<i style="position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--acc);animation:scan 1.2s steps(6) infinite"></i></div></div>`,
  expo: () => `<div class="c"><div style="width:74px;height:130px;border:3px solid var(--ink);border-radius:14px;position:relative;overflow:hidden;background:var(--card)"><div style="position:absolute;inset:0;background:var(--soft);border-radius:10px 10px 0 0;animation:sheet 3s infinite"></div></div></div>`,
  reel: () => `<div class="c"><div style="border:3px solid var(--ink);border-radius:8px;background:var(--soft);animation:ratio 3s ease-in-out infinite"></div></div>`,

  // 추가 효과
  chipout: () => `<div class="c" style="flex-wrap:wrap;gap:6px;padding:0 12px;align-content:center">${["기획", "촬영", "야근", "편집"].map((t, i) => `<span style="position:relative;font-size:11px;font-weight:800;padding:4px 10px;border-radius:12px;background:${i === 2 ? "var(--soft)" : "var(--card)"};border:1.5px solid var(--ink);${i === 2 ? "animation:chipOut 3.4s infinite" : ""}">${t}${i === 2 ? `<i style="position:absolute;left:6px;right:6px;top:50%;height:2px;background:var(--acc);transform-origin:left;animation:strike 3.4s infinite both"></i>` : ""}</span>`).join("")}</div>`,
  status: () => `<div class="c" style="flex-direction:column;gap:10px">${[0, .8].map(d => `<div style="position:relative;width:84px;height:26px;font-size:11px;font-weight:800"><span style="position:absolute;inset:0;border-radius:13px;background:var(--mute);display:flex;align-items:center;justify-content:center;gap:5px;animation:folA 3.4s ${d}s infinite both"><i style="width:7px;height:7px;border-radius:4px;background:var(--acc);animation:blink .8s steps(1) infinite"></i>진행 중</span><span style="position:absolute;inset:0;border-radius:13px;background:var(--acc);color:#fff;display:flex;align-items:center;justify-content:center;animation:folB 3.4s ${d}s infinite both">완료 ✓</span></div>`).join("")}</div>`,
  countchip: () => `<div class="c"><div style="display:flex;align-items:center;gap:7px;border:1.5px solid var(--ink);border-radius:14px;padding:5px 10px;background:var(--card);font-size:11px;font-weight:800">설치됨 <span data-step="4">0/4</span><span style="display:flex;gap:3px">${dots(4, () => `<i data-pip style="width:7px;height:7px;border-radius:4px;background:var(--mute);transition:background .15s"></i>`)}</span></div></div>`,
  statpill: () => `<div class="c"><div style="display:flex;align-items:center;gap:7px;background:var(--ink);color:var(--bg);border-radius:16px;padding:6px 12px;font-weight:800;font-size:14px;font-variant-numeric:tabular-nums"><i style="width:0;height:0;border-left:9px solid var(--acc);border-top:6px solid transparent;border-bottom:6px solid transparent"></i><span data-odo="128000">0</span></div></div>`,
  modebar: () => `<div style="position:absolute;left:8px;right:8px;top:30px;display:flex;align-items:center;gap:6px;animation:slideIn 3.4s infinite both"><i style="width:22px;height:22px;border-radius:7px;background:var(--acc)"></i><span style="font-size:8.5px;letter-spacing:.22em;font-weight:800">AUTO MODE</span><span style="margin-left:auto;font-size:9px;font-weight:800;background:var(--soft);color:var(--acc);padding:2px 7px;border-radius:9px;animation:pop 3.4s .4s infinite both">ON</span></div><div style="position:absolute;inset:66px 8px 16px;border-radius:8px;background:var(--card);border:1.5px solid var(--line);padding:9px">${skelBars(3)}</div>`,
  codebox: () => `<div style="position:absolute;inset:28px 10px;background:var(--night);border-radius:8px;padding:10px;font-family:ui-monospace,Consolas,monospace;font-size:10px;line-height:1.9;color:#E9DDE5">${["const a = 1", "run(a)", "// done"].map((t, i) => `<div style="white-space:nowrap;overflow:hidden;width:0;animation:typeW 3.6s ${i * .4}s steps(10) infinite;${i === 2 ? "color:var(--glow)" : ""}">${t}</div>`).join("")}</div>`,
  herodock: () => `<div style="position:absolute;left:34px;top:40px;width:60px;height:60px;border-radius:14px;background:var(--acc);box-shadow:0 6px 14px rgba(0,0,0,.15);transform-origin:100% 0;z-index:2;animation:dock 4s ease-in-out infinite"></div><div style="position:absolute;left:12px;right:40px;top:50px;animation:fadeLate 4s infinite both">${skelBars(4)}</div>`,
  swatch: () => `<div class="c" style="flex-direction:column;gap:18px"><div style="position:relative;display:flex;gap:8px">${["var(--ink)", "var(--acc)", "var(--apricot)", "var(--plum)"].map(c => `<i style="width:20px;height:20px;border-radius:10px;background:${c}"></i>`).join("")}<i style="position:absolute;left:-3px;top:-3px;width:26px;height:26px;border-radius:13px;border:2px solid var(--acc);animation:ring 4s infinite"></i></div><i style="width:100px;height:26px;border-radius:7px;animation:swC 4s infinite"></i></div>`,
  note: () => `<div style="position:absolute;left:14px;top:28px;padding:8px 10px;background:var(--soft);rotate:-5deg;box-shadow:2px 3px 0 var(--mute);font-family:'Nanum Pen Script','Segoe Print',cursive;font-size:16px;font-weight:700;animation:pop 3.4s infinite both">여기가 핵심!</div><svg viewBox="0 0 128 150" style="position:absolute;inset:0"><path d="M56 70 C62 96 82 104 96 112" stroke="var(--acc)" stroke-width="2.5" fill="none" stroke-linecap="round" style="--L:70;stroke-dasharray:70;animation:draw 3.4s .4s infinite"/><rect x="84" y="112" width="34" height="24" rx="5" fill="var(--ink)"/></svg>`,
  noir: () => `<div style="position:absolute;inset:0;background:#0F0B10"></div><div style="position:absolute;left:-20%;right:-20%;top:-34px;height:76px;background:radial-gradient(ellipse at center,var(--glow),transparent 70%);opacity:.6;animation:beam 3s ease-in-out infinite alternate"></div><div style="position:absolute;left:-20%;right:-20%;bottom:-34px;height:76px;background:radial-gradient(ellipse at center,var(--glow),transparent 70%);opacity:.6;animation:beam 3s 1.5s ease-in-out infinite alternate"></div><div class="c"><b style="color:#fff;font-size:15px">주인공 장면</b></div>`,
  bow: () => `<svg viewBox="0 0 128 150" style="position:absolute;inset:0"><g style="transform-box:fill-box;transform-origin:center;animation:pop 3s infinite both"><path d="M64 70 C44 50 30 60 38 76 C44 88 56 80 64 74Z" fill="var(--acc)"/><path d="M64 70 C84 50 98 60 90 76 C84 88 72 80 64 74Z" fill="var(--acc)"/><path d="M60 74 L50 104 L58 100 L62 106 Z M68 74 L78 104 L70 100 L66 106Z" fill="var(--acc)" opacity=".8"/><circle cx="64" cy="72" r="6" fill="var(--plum)"/></g></svg>${[[24, 34, 12, .4], [96, 40, 10, .9], [100, 100, 13, 1.3], [22, 100, 9, .1]].map(([x, y, s, d]) => `<span style="position:absolute;left:${x}px;top:${y}px;font-size:${s}px;line-height:1;color:var(--acc);animation:twinkle 1.8s ${d}s ease-in-out infinite">✦</span>`).join("")}`,
};

// [카테고리, 이름, 영어 용어, 설명, 이렇게 말하기, 예시, 처음 추천]
const records = [
  ["type","글자 쪼개 등장","Kinetic typography","제목을 글자·단어 단위로 쪼개 차례로 떨어지거나 튀어나오게","이 제목 글자 하나씩 위에서 떨어지듯 0.05초 간격으로 나오게, 떨어질 때 살짝 기울었다가 바로 서게","split"],
  ["type","마스크 리빌","Mask reveal","줄마다 아래에서 닦아 올리듯 나타남. 큰 명조 제목에 잘 어울림","제목을 줄마다 아래에서 위로 닦아 올리듯 마스크로 나오게, 줄 사이 0.15초 간격","mask"],
  ["type","블러 인","Blur in","흐릿했다 또렷해지며 본문이 한 줄씩 등장","본문 3줄이 흐릿했다가 또렷해지면서 한 줄씩 나오게","blurin"],
  ["type","타이핑","Typewriter","문장이 한 글자씩 쳐지고 다 치면 커서 깜빡","이 문장 한 글자씩 쳐지게, 다 치면 커서 깜빡","typing",1],
  ["type","스트리밍 텍스트","Streaming text","AI 답변처럼 단어 덩어리로 촤르륵 떠오름","AI 답변이 타이핑 말고 단어 덩어리로 살짝 흐릿하게 떠오르게","stream"],
  ["type","단어 하이라이트 자막","Karaoke captions","말하는 단어만 켜지고 핵심 단어는 강조색. 녹음 타이밍에 맞춤","녹음에 단어별 자막 입혀줘. 지금 말하는 단어만 진하게, 핵심 단어는 강조색으로","karaoke",1],
  ["type","2줄 자막","Two-line caption","윗줄 흰색, 아랫줄 강조색 + 테두리. 단어마다 톡 튀어나옴","자막 2줄로: 윗줄 흰색, 아랫줄 강조색에 흰 테두리, 단어마다 톡 튀어나오게","twoline"],
  ["type","하단 이름표","Lower third","이름·직함 바가 옆에서 미끄러져 들어왔다 나감","화면 왼쪽 아래에 이름·직함 바가 옆에서 미끄러져 들어오고 3초 뒤 나가게","lower3",1],
  ["type","제목 위 작은 라벨","Eyebrow","자간 넓은 작은 라벨이 먼저 깔리고 제목이 따라옴","제목 위에 자간 넓은 작은 라벨 먼저 나오고, 0.2초 뒤 제목이 따라오게","eyebrow"],
  ["type","그어지는 밑줄","Draw line","제목 아래 선이 왼쪽에서 오른쪽으로 그어짐","제목 나온 다음 아래 선이 왼쪽에서 오른쪽으로 그어지게","rule"],
  ["type","형광펜 강조","Highlight sweep","핵심 문장에 형광펜이 왼쪽부터 칠해짐. 기사·글 캡처 위에도","이 문단에서 핵심 문장만 형광펜이 왼쪽부터 칠해지게","highlight",1],
  ["type","사람 뒤 큰 글자","Text behind subject","큰 글자가 사람 뒤에 깔림(배경 → 글자 → 누끼 사람 순서)","이 사진 사람 누끼 따서, 큰 제목이 사람 뒤에 깔리게","textbehind"],
  ["type","대형 워터마크 숫자","Watermark number","배경에 흐릿하게 깔리는 거대한 장 번호","배경 오른쪽 위에 거대한 장 번호 07을 흐릿하게 깔아줘","watermark"],
  ["type","손글씨 메모","Handwritten note","손글씨 메모가 비스듬히 붙고 화살표가 그어짐","강조할 곳 옆에 손글씨 메모가 비스듬히 톡 붙고, 메모에서 대상까지 화살표가 그어지게","note"],

  ["number","카운트업","Count up","0에서 목표 숫자까지 빠르게 올라가다 천천히 멈춤","숫자가 0에서 72,000까지 올라가게, 끝에서 천천히 멈추게","odo",1],
  ["number","슬롯 카운터","Odometer","숫자가 자리마다 슬롯머신처럼 돌다가 멈춤","팔로워 숫자가 슬롯머신처럼 자리마다 돌다가 4,852에서 멈추게","slot"],
  ["number","진행 게이지","Progress gauge","게이지가 차오르며 n/전체 숫자도 같이 올라감","진행 게이지가 차오르면서 오른쪽 숫자도 0/12에서 12/12까지 같이 올라가게","gauge"],
  ["number","막대·선 그래프","Bar & line chart","막대가 0에서 차오르고 그 위로 선이 왼쪽부터 그려짐","막대는 0에서 차오르게, 그 위로 선 그래프가 왼쪽부터 그려지게. 숫자는 내가 준 그대로","barline",1],
  ["number","차트 레이스","Bar chart race","막대 길이가 바뀌면서 순위가 뒤집힘","이 데이터로 막대 차트 레이스: 막대가 자라면서 순위 바뀌면 자리 바꾸게","race"],
  ["number","인포그래픽 순차","Animated infographic","아이콘·숫자가 위에서부터 차례로 톡톡","이 숫자 3개 인포그래픽으로, 위에서부터 0.25초 간격으로 톡톡 나오게","infographic"],
  ["number","흐름도","Flow diagram","상자가 하나씩 나오고 연결선을 따라 점이 흐름","이 과정 흐름도로: 상자 하나씩 나오고 연결선 따라 점이 흐르게","flow"],
  ["number","가지 뻗기","Fan-out","원본 1개에서 가지가 그어지며 결과 N개가 차례로","원본 1개에서 가지 3개가 그어지면서 결과물 3개가 차례로 나오게","fantree"],
  ["number","달력 채우기","Calendar fill","달력 칸이 하나씩 차오르고 '전 → 후' 알약이 뜸","달력 칸에 일정 블록이 하나씩 차오르고, 마지막에 '14시간 → 6분' 알약 뜨게","calendar"],
  ["number","입자가 모여 숫자","Particle reveal","흩어진 점들이 가운데로 모여 숫자가 됨","흩어진 점들이 가운데로 모이면서 10K 숫자가 되게","particles"],
  ["number","카운트다운","Countdown","3·2·1 숫자가 카드처럼 뒤집히며 넘어감","3, 2, 1 카운트다운 숫자가 카드처럼 뒤집히면서 넘어가게","countdown"],
  ["number","수식·그래프 그리기","Math animation","좌표축 위에 곡선이 그려지고 수식이 붙음","좌표축 그리고 사인 곡선이 왼쪽부터 그려지면서 옆에 수식 뜨게","graph"],
  ["number","카운트 칩","Count chip","'설치됨 3/4' 숫자와 점이 하나씩 같이 차오름","작은 칩에 '설치됨 0/4' 넣고, 하나 끝날 때마다 숫자 올라가고 옆 점도 하나씩 켜지게","countchip"],
  ["number","조회수 알약","Stat pill","▶ 아이콘 알약 안에서 숫자가 올라감","▶ 아이콘 있는 검정 알약 안에서 조회수가 0에서 128,000까지 올라가게","statpill"],

  ["click","팝업","Pop in","박스가 아래에서 톡 튀어 올라와 살짝 넘쳤다 자리 잡기","이 박스가 아래에서 톡 튀어 올라오게, 살짝 넘쳤다가 자리 잡게","popin",1],
  ["click","순차 등장","Stagger","표·목록이 위에서부터 한 줄씩","이 표 위에서부터 한 줄씩 0.2초 간격으로 나오게","rows"],
  ["click","커서 클릭","Cursor click","커서가 버튼까지 가서 클릭하고, 누르면 상태가 바뀜","커서가 오른쪽 아래에서 체크박스까지 가서 클릭하고, 누르면 체크되게","cursor",1],
  ["click","체크리스트 채우기","Checklist","항목이 위에서부터 차례로 체크됨","체크리스트 4개가 위에서부터 0.4초 간격으로 체크되게","checklist",1],
  ["click","스피너 → 체크","Spinner to check","로딩 원이 돌다가 차례로 완료 체크로 바뀜","각 줄 앞 로딩 원이 돌다가 0.4초 간격으로 체크로 바뀌게","spin2check"],
  ["click","에러 흔들림","Error shake","틀린 칸은 좌우로 흔들리며 테두리 색이 바뀌고, 맞는 칸은 체크","틀린 입력칸은 좌우로 3번 흔들리고 테두리 빨개지게, 맞는 칸은 체크 뜨게","shake"],
  ["click","드래그 & 드롭","Drag & drop","커서가 카드를 집어 다른 칸에 놓고 빈자리는 채워짐","커서가 이 카드를 집어서 '완료' 칸에 놓고, 빈자리는 아래 카드가 올라와 채우게","drag"],
  ["click","토스트·뱃지","Toast & badge","저장 누르면 알림이 떴다 사라지고 아이콘에 숫자 뱃지","저장 버튼 누르면 아래에서 알림 떴다가 2초 뒤 사라지고, 오른쪽 위 아이콘에 1 뱃지 뜨게","toast"],
  ["click","토글 스위치","Toggle","스위치가 살짝 튕기며 켜지고 색이 바뀜","토글 스위치가 살짝 튕기면서 켜지고 색이 바뀌게","toggle"],
  ["click","도장 + 취소선","Stamp & strike","문장에 줄이 그어지고 도장이 쾅","이 문장에 취소선 그어지고, 아래에 '최종' 도장이 크게 왔다가 쾅 찍히게","stamp"],
  ["click","손그림 동그라미","Hand-drawn circle","강조할 숫자 주변에 손으로 그린 원이 그어짐","이 숫자 주변에 손으로 대충 그린 것 같은 동그라미가 그어지게","handcircle"],
  ["click","버튼 → 플레이어","Morph","작은 버튼이 커지면서 영상 플레이어로 변신","재생 버튼이 커지면서 영상 플레이어 창으로 변하게","morph"],
  ["click","빈 슬롯 채우기","Drop slots","점선 빈칸을 먼저 보여주고 내용이 하나씩 꽂힘","점선 빈칸 3개 먼저 보여주고, 내용이 위에서 하나씩 떨어져 꽂히게","dropslot"],
  ["click","팔로우 클릭","Follow CTA","프로필 카드에 커서가 가서 팔로우 → 팔로잉 ✓","마지막 장면에 프로필 카드 띄우고, 커서가 팔로우 눌러서 '팔로잉 ✓'로 바뀌게","follow"],
  ["click","댓글 → DM 자동답장","Comment to DM","댓글에 키워드 입력 → 등록 → DM으로 파일 도착","댓글창에 '자료' 입력되고 등록되면, DM 말풍선으로 PDF 2개 도착하는 장면","commentdm"],
  ["click","단계 배지","Step badge","배지 글자가 위로 굴러 바뀌고 아래 점이 채워짐","위에 '1일차 오전' 배지 띄우고, 단계 바뀔 때마다 글자가 위로 굴러 바뀌고 아래 점 하나씩 채워지게","stepbadge"],
  ["click","로고 연결","Logo link","두 로고 사이에 선이 그어지고 '연결됨' 알약","로고 2개 사이에 연결선 그어지고 점이 흐르면서 '연결됨' 알약 뜨게","logolink"],
  ["click","칩 빼기","Chip out","빼야 할 칩에 줄이 그어지고 옆으로 밀려나 사라짐","칩 4개 중 '야근' 칩에 줄 그어지고 옆으로 밀려나면서 사라지게","chipout"],
  ["click","상태 칩","Status chip","'진행 중' 점이 깜빡이다 '완료 ✓'로 바뀜","상태 칩이 '진행 중'에서 점 깜빡이다가 차례로 '완료 ✓'로 바뀌게","status"],
  ["click","컬러 선택","Swatches","색 동그라미 사이로 선택 링이 옮겨 다니고 미리보기 색도 같이 바뀜","색 동그라미 4개 사이로 선택 링이 하나씩 옮겨 가고, 아래 미리보기 색도 같이 바뀌게","swatch"],

  ["screen","앱 창 등장","Window pop","배경 위로 앱 창이 톡 뜨고 커서가 들어옴","배경 위로 앱 창이 톡 뜨고, 커서가 아래에서 들어와 창 가운데 멈추게","window"],
  ["screen","스켈레톤 목업","Skeleton UI","글자 자리를 회색 바로 채워 진짜 사이트처럼 보이게","브라우저 창 안에 글자 대신 회색 바로 랜딩페이지 레이아웃 목업 만들어줘","skel"],
  ["screen","2.5D 화면 카드","2.5D browser","화면녹화가 기울어진 채 들어와 펴지고 원하는 곳 확대","이 화면녹화를 비스듬히 기울어진 브라우저 창으로 넣고, 펴진 다음 버튼 부분 확대","browser25",1],
  ["screen","비포·애프터 슬라이더","Before / After","손잡이가 들어와 전·후 화면을 나눠 보여줌","원본이랑 완성본 겹쳐놓고, 손잡이가 오른쪽에서 들어와 가운데 멈추게","beforeafter",1],
  ["screen","큰 창 → 작은 카드","Shrink to card","큰 창이 작은 카드로 줄어들며 구석으로","큰 창이 작은 카드로 줄어들면서 오른쪽 아래 구석으로 가게","shrink"],
  ["screen","버전 나란히","Variants","같은 결과의 다른 버전이 차례로 깔림","같은 디자인 4개 버전이 2×2로 차례로 깔리게","adv"],
  ["screen","결과 파일 칩","File chip","결과물이 파일로 툭 떨어져 자리 잡음","작업 끝나면 '결과.pdf' 파일 칩이 위에서 툭 떨어져 통통 튀고 자리 잡게","filechip"],
  ["screen","유리 카드","Glassmorphism","흐르는 배경 위 반투명 유리 카드","흐르는 그라데이션 배경 위에 반투명 유리 카드 올려줘, 위쪽 테두리만 살짝 빛나게","glass"],
  ["screen","3D 기울어진 카드","Tilt card","카드가 비스듬히 기울어진 채 들어와 멈춤","카드가 왼쪽에서 3D로 비스듬히 기울어진 채 들어와서 살짝만 기울어진 채 멈추게","tilt"],
  ["screen","딱딱한 그림자 카드","Brutal card","진한 테두리 카드가 들리며 딱딱한 그림자가 생김","진한 테두리 카드가 살짝 들리면서 오른쪽 아래에 딱딱한 그림자 생기게","brutal"],
  ["screen","터미널 장면","Terminal","진짜 같은 터미널에 명령어가 쳐지고 결과 출력","터미널 창에 명령어 쳐지고 0.5초 뒤 '✓ done' 출력되게, 네온 없이 담백하게","term"],
  ["screen","채팅 말풍선","Chat bubbles","대화 말풍선이 순서대로 올라옴","이 대화를 메신저 말풍선으로, 한 줄씩 0.4초 간격으로 올라오게","chat"],
  ["screen","만드는 중 파이프라인","Build pipeline","체크리스트·폰 화면·진행 바가 한 시계로 같이 움직임","왼쪽 체크리스트 체크될 때마다 오른쪽 폰 화면이 한 줄씩 채워지고, 아래 진행 바도 같이 차게","build"],
  ["screen","챕터 바","Chapter bar","맨 위 진행 칸이 채워지며 '1/3 → 2/3'으로 바뀜","화면 맨 위에 3칸 챕터 바 넣고, 장면 넘어갈 때 칸 채워지면서 '1/3' 글자도 굴러 바뀌게","chapter"],
  ["screen","얼굴 + UI 반반","Face split","위는 UI 모션 카드, 아래는 말하는 얼굴","화면 위 60%는 UI 모션 카드, 아래는 내 얼굴 영상. 경계는 둥글게","facesplit"],
  ["screen","상단 모드바","Mode bar","왼쪽 아이콘 칩 + 자간 넓은 라벨, 오른쪽 상태 알약","화면 위에 모드바 넣어줘: 왼쪽 아이콘 칩이랑 자간 넓은 라벨, 오른쪽에 'ON' 알약 톡","modebar"],
  ["screen","코드 박스","Code box","어두운 박스 안에 코드가 한 줄씩 쳐짐","어두운 코드 박스 안에 코드 3줄이 한 줄씩 쳐지게, 마지막 줄은 강조색","codebox"],
  ["screen","주인공 구석 상주","Hero dock","주인공 물건이 크게 나왔다가 구석으로 작아져 계속 머무름","주인공 물건이 가운데 크게 나왔다가 오른쪽 위 구석으로 작아져서 계속 떠 있고, 빈자리에 설명이 나오게","herodock"],

  ["transition","망점 와이프","Halftone wipe","망점이 대각선으로 덮었다 빠지며 장면 전환","망점이 왼쪽 위부터 대각선으로 덮었다가 빠지면서 다음 장면으로 넘어가게","halftone"],
  ["transition","빛 번짐 전환","Light leak","빛줄기가 대각선으로 쓸고 지나가며 컷 전환","컷 넘어갈 때 핑크 빛줄기가 대각선으로 쓸고 지나가게","leak",1],
  ["transition","플래시 컷","Flash cut","흰 플래시로 컷을 강조","강조하는 컷마다 흰 플래시 0.1초 넣어줘","flash"],
  ["transition","원형 와이프","Circle wipe","다음 장면이 구석에서 원으로 퍼지며 덮음","다음 장면이 왼쪽 위 구석에서 원으로 퍼지면서 덮게","ptrans"],
  ["transition","멈춤 + 외곽선","Freeze frame","화면이 흑백으로 멈추고 사람에 흰 외곽선 + 이름표","이 순간 화면 흑백으로 멈추고, 사람한테 흰 외곽선이랑 이름표 톡 뜨게","freeze"],
  ["transition","비트 컷","Beat sync","음악 박자에 맞춰 컷이 넘어감","이 음악 박자에 맞춰 컷 나눠줘, 강한 박자에 장면 바뀌게","beat"],
  ["transition","켄 번스","Ken Burns","사진이 천천히 확대·이동하며 살아 움직임","사진마다 천천히 확대되면서 살짝 옆으로 움직이게, 왼쪽 아래에 날짜 자막","kenburns"],
  ["transition","카메라 무빙","Camera dolly","한 장면 안에서 카메라가 계속 앞으로 이동","한 장면 안에서 카메라가 천천히 앞으로 나아가게, 바닥 격자가 다가오게","dolly"],
  ["transition","무음 자동 컷","Auto cut","촬영본에서 말 없는 구간을 찾아 잘라냄","이 촬영본 말 없는 구간 다 잘라서 템포 빠르게 만들어줘","autocut"],
  ["transition","첫 3초 훅","Hook","세로 화면 첫 3초에 결과·질문을 먼저 보여줌","이 영상 첫 3초에 결과 화면이랑 질문 자막 먼저 띄우게 고쳐줘","short"],

  ["bg","메쉬 그라데이션","Mesh gradient","색 덩어리가 천천히 흐르며 화면이 물듦","주제색 3개로 메쉬 그라데이션 배경 깔고 천천히 흐르게","mesh",1],
  ["bg","오로라","Aurora","어두운 바탕 위로 로즈·라일락·피치 빛이 흐름","어두운 바탕에 로즈·라일락·피치 빛이 오로라처럼 흐르는 배경","aurora"],
  ["bg","빛 구슬","Glow orbs","흐릿한 빛 구슬이 떠다니며 깊이감","배경에 흐릿한 빛 구슬 4개가 천천히 떠다니게","orbs"],
  ["bg","반짝이 입자","Sparkles","별 모양 반짝이가 여기저기 깜빡","배경 곳곳에 별 모양 반짝이가 하나씩 커졌다 작아지며 깜빡이게","sparkles"],
  ["bg","필름 그레인·종이 질감","Film grain","화면 전체에 미세한 노이즈 질감","화면 전체에 필름 그레인 질감 아주 약하게 깔아줘","grain"],
  ["bg","격자 바닥","Grid","얇은 격자 위로 포인트가 칸칸이 이동","배경에 얇은 격자 깔고 포인트 점이 칸을 따라 이동하게","grid"],
  ["bg","나뭇잎 그림자","Leaf shadow","밝은 바탕에 흐릿한 나뭇잎 그림자가 흔들림","밝은 바탕에 흐릿한 나뭇잎 그림자가 바람에 천천히 흔들리게","leaf"],
  ["bg","스포트라이트","Spotlight","어두운 무대에 위에서 빛기둥 + 먼지","어두운 무대에 위에서 빛기둥 내려오고 먼지가 천천히 떠오르게","spotlight"],
  ["bg","색 전환","Color shift","색이 탁하지 않게 부드럽게 넘어감","배경색이 로즈에서 피치로 탁하지 않게 천천히 넘어가게(OKLCH로)","color"],
  ["bg","코드 생성 아트","Generative art","코드로 그린 곡선들이 계속 흐름","코드로 흐르는 곡선들 그려서 배경으로, 계속 천천히 흐르게","genart"],
  ["bg","어두운 무대 빛","Noir glow","검정 바탕 위아래로 로즈 빛이 번갈아 숨 쉼","검정 바탕에 위아래로 로즈 빛이 번갈아 은은하게 밝아졌다 어두워지게","noir"],

  ["3d","3D 회전 물체","3D object","입체 물체가 천천히 돌아감","가운데 3D 큐브가 천천히 돌아가게, 면마다 다른 색","cube"],
  ["3d","3D 글자","3D text","두께 있는 글자가 좌우로 기울며 흔들림","두께 있는 3D 글자로 제목 만들고 좌우로 천천히 기울게","text3d"],
  ["3d","금속·크롬 재질","Chrome material","빛 반사가 표면을 따라 미끄러짐","이 물체 크롬 재질로 바꾸고 빛 반사가 표면 따라 움직이게","chrome"],
  ["3d","빛 번짐","Bloom","밝은 부분이 은은하게 번지며 숨 쉬듯","밝은 부분에 빛 번짐 넣고 숨 쉬듯 커졌다 작아지게","bloom"],
  ["3d","물결","Wave shader","표면이 파도처럼 출렁임","배경이 파도처럼 출렁이는 셰이더로","wave"],
  ["3d","글리치","Glitch","색이 어긋나며 지지직","제목에 글리치 효과: 색이 좌우로 어긋나면서 지지직","glitch"],
  ["3d","입자 폭발","Particle burst","가운데서 색종이·입자가 터짐","가운데서 색종이 입자가 사방으로 터지게","burst"],
  ["3d","아스키 문자 효과","ASCII","문자로 그린 화면이 출렁임","이 영상 아스키 문자로 바꿔서 해커 화면처럼","ascii"],

  ["logo","로고 선 그리기","Logo draw","로고 외곽선이 그려지며 나타남","로고 외곽선이 그려지면서 나타나게, 다 그리면 안쪽 채워지게","logo"],
  ["logo","사진 로고 → 움직이는 로고","Vector logo","로고 사진을 벡터로 따서 등장 애니메이션","이 로고 사진 벡터로 따서 톡 튀어나오는 등장 애니메이션 만들어줘","vector"],
  ["logo","네온 오프닝","3D title","어두운 공간에서 카메라가 다가가며 네온 제목 착지","8초 3D 오프닝: 어두운 공간에서 카메라가 다가가고 네온 제목 착지","title3d"],
  ["logo","한 요소만 루프 표지","Loop cover","표지에서 한 요소만 무한 반복","이 표지에서 아이콘 하나만 무한 루프로 움직이는 GIF","loopcover"],
  ["logo","리본·반짝 장식","Bow & sparkle","리본이 톡 붙고 주변에 반짝이가 깜빡","제목 옆에 리본 장식이 톡 붙고, 주변에 작은 반짝이가 하나씩 깜빡이게","bow"],

  ["format","설명 영상","Explainer","문제 → 방법 → 결과로 넘어가는 30~90초","이 내용 60초 설명 영상으로: 문제 → 방법 → 결과 3장면, 나레이션에 자막 맞춰서","explainer"],
  ["format","다큐 스타일","Vox style","망점 질감, 좁고 두꺼운 글씨, 살짝 덜컹거리는 움직임","Vox 다큐 스타일로: 망점 질감 배경, 좁고 두꺼운 제목, 살짝 덜컹거리게","vox"],
  ["format","화이트보드","Whiteboard","펜이 그림을 그려 나감","손으로 화이트보드에 그림 그려 나가는 설명 영상","whiteboard"],
  ["format","아이소메트릭","Isometric","블록이 비스듬한 각도로 하나씩 쌓임","아이소메트릭 각도로 블록이 하나씩 쌓이는 장면","iso"],
  ["format","지도 애니","Map","경로가 그려지고 핀이 떨어짐","지도에 출발지에서 도착지까지 경로 그려지고 핀 떨어지게","map"],
  ["format","종이 콜라주","Collage","찢은 종이 조각이 밀려 들어오는 B롤","이 문장을 망점 종이 콜라주 B롤로, 종이 조각이 하나씩 밀려 들어오게","collage"],
  ["format","리소 인쇄 질감","Riso print","2색 판화처럼 살짝 어긋난 인쇄 질감","숫자 강조 장면을 리소 인쇄 2색 질감으로, 색판이 살짝 어긋나게","riso"],
  ["format","손그림 애니","Doodle","손으로 그린 선이 툭툭 끊기며 그려짐","손그림 스타일로, 선이 툭툭 끊기면서 그려지게","doodle"],
  ["format","후기 영상","Testimonial","후기 문장이 뜨고 별점이 하나씩 채워짐","이 후기를 영상으로: 문장 먼저 뜨고 별 5개가 하나씩 채워지게","stars"],
  ["format","할인 공개","Price reveal","정가에 취소선 → 할인가 쾅","정가에 취소선 그어지고 할인가가 크게 쾅, 옆에 할인율 칩","price"],
  ["format","연말 결산","Wrapped","큰 숫자를 하나씩 공개하는 결산 영상","올해 결산 영상: '올해 가장 많이 한 일' 다음에 큰 숫자 하나씩 공개","wrapped"],
  ["format","런칭 영상","Launch video","실제 화면 + 느린 카메라 + 타이핑 프롬프트","30초 런칭 영상: 실제 화면 천천히 줌, 아래에 프롬프트 타이핑, 마지막 CTA","launch"],
  ["format","키노트 스타일","Keynote","화면 위 노치가 위젯처럼 자라남","애플 키노트처럼: 화면 위 노치가 위젯처럼 커지면서 알림 보여주게","notch"],
  ["format","홍보 숏폼","Promo","질문 훅 → 증거 3장 → 안내","15초 홍보 영상: 질문 하나 → 증거 화면 3장 → 마지막 안내","promo"],
  ["format","촬영본 위 그래픽","B-roll overlay","말하는 영상에 문장마다 그래픽을 얹음","내 촬영본에 문장마다 핵심 자막 카드 얹어줘, 원본 영상은 손대지 말고","broll"],
  ["format","AI 비교 영상","Showdown","같은 요청을 AI 3개에 주고 결과를 나란히","같은 요청을 AI 3개 결과로 나란히 비교하는 영상","showdown"],
  ["format","PPT → 영상","Slides to video","슬라이드가 나레이션에 맞춰 넘어감","이 PPT를 나레이션에 맞춰 넘어가는 영상으로","slides"],

  ["sound","효과음 자동 배치","SFX cues","장면 타이밍에 맞춰 효과음이 하나씩 꽂힘","장면 바뀌는 타이밍마다 효과음 넣어줘, 연타음 말고 하나씩","sfxline"],
  ["sound","배경음악 만들기","Soundtrack","영상 길이·컷에 맞는 배경음악","이 영상 길이랑 컷에 맞는 잔잔한 배경음악 깔아줘","music"],
  ["sound","소리 점검","Audio check","소리가 튀거나 너무 크지 않은지 확인","이 영상 소리 튀는 데 없는지, 음량 적당한지 점검해줘","listen"],

  ["plan","레퍼런스 뜯기","Reference to motion","좋아하는 영상의 움직임을 장면별 프롬프트로","이 레퍼런스 영상 움직임 뜯어서 내 주제로 장면별 프롬프트 써줘","ref"],
  ["plan","똑같이 다시 만들기","Recreate","영상 파일을 편집 가능한 프로젝트로 재구성","이 영상 장면별로 똑같이 다시 만들고 원본이랑 비교해줘","reverse"],
  ["plan","모션 프롬프트 8칸","Motion prompt","한 장면을 기준·규격·룩·움직임·금지 등 8칸으로","이 장면 모션 프롬프트 8칸으로 써줘: 기준·규격·규칙·룩·움직임·금지·점검·장면","prompt"],
  ["plan","내 모션 규칙 만들기","Brand motion","색·글씨·속도를 정리한 내 모션 규칙 파일","내 영상 3개 보고 색·글씨·움직임 속도 정리한 모션 규칙 파일 만들어줘","brand"],
  ["plan","모션 속도 정하기","Art direction","영상 전체의 속도·에너지 나누기","이 영상 전체 모션 속도 정해줘: 빠른 장면, 보통, 느린 장면 나눠서","artdir"],
  ["plan","구도 잡기","Composition","시선이 먼저 갈 곳과 요소가 들어오는 방향","이 화면 구도 잡아줘: 시선 먼저 갈 곳이랑 요소 들어오는 방향","compose"],
  ["plan","이징 고르기","Easing","같은 이동도 곡선에 따라 느낌이 달라짐","움직임이 뻣뻣해, 들어올 땐 ease-out으로 바꿔줘","easing"],
  ["plan","스프링","Spring","통통 튀며 자리 잡는 물리적인 움직임","이 요소 떨어질 때 스프링처럼 한 번 튕기고 자리 잡게","spring"],
  ["plan","효과 이름 찾기","Vocabulary","'그 통통 튀는 거'를 정확한 용어로","이 움직임 정확한 이름이 뭐야? 다음에 그 이름으로 부를 수 있게","vocab"],
  ["plan","움직일 곳 찾기","Find spots","어디를 움직이고 어디는 가만히 둘지","이 화면에서 움직이면 좋은 곳이랑 가만히 둬야 할 곳 골라줘","find"],
  ["plan","움직임 검수","Motion review","이징·길이·퇴장·겹침을 하나씩 점검","만든 애니메이션 검수해줘: 이징, 길이, 퇴장, 겹침","review"],
  ["plan","과한 모션 덜기","Tone down","정신없는 움직임을 덜어 차분하게","너무 정신없어, 꼭 필요한 움직임만 남겨줘","remove"],
  ["plan","버벅임 고치기","Performance","끊기는 애니메이션 원인 찾기","애니메이션이 버벅여, 원인 찾아서 60fps로 고쳐줘","perf"],
  ["plan","움직임 줄이기 대응","Reduced motion","'움직임 줄이기'를 켠 사람 배려","'움직임 줄이기' 켠 사람한테는 움직임 빼고 보이게","reduce"],
  ["plan","AI 티 안 나게 다듬기","Polish","어수선한 화면을 위계·여백·글씨로 정리","이 화면 AI가 만든 티 안 나게 다듬어줘: 글씨 위계·여백·색","polish"],

  ["tool","Remotion","Remotion","React 코드로 영상 만들고 mp4로 렌더","Remotion으로 이 장면 만들어서 1080×1920 mp4로 뽑아줘","code"],
  ["tool","HyperFrames","HyperFrames","HTML로 영상 만들기. 촬영본 위 자막·그래픽에 강함","HyperFrames로 촬영본 위에 자막이랑 그래픽 얹어줘","hf"],
  ["tool","완성 블록 가져다 쓰기","Blocks","전환·배경·UI 블록을 복붙해서 조립","완성 블록 목록에서 전환이랑 배경 골라서 장면 조립해줘","blocks"],
  ["tool","웹사이트 → 영상","Site to video","웹사이트를 캡처해서 스크롤하는 소개 영상으로","이 사이트 캡처해서 스크롤하며 보여주는 소개 영상 만들어줘","site"],
  ["tool","스크롤 애니메이션","GSAP scroll","웹페이지에서 스크롤에 맞춰 움직임","GSAP으로 스크롤하면 섹션이 고정되고 글자가 하나씩 나오게","scroll"],
  ["tool","애프터이펙트","After Effects","익스프레션·리깅·내보내기","애프터이펙트에서 이 레이어 흔들리게 하는 익스프레션 써줘","ae"],
  ["tool","로티","Lottie","가벼운 JSON 애니메이션 파일","이 로딩 아이콘 로티(JSON) 파일로 만들어줘","lottie"],
  ["tool","SVG 선 그리기","SVG draw","서명·아이콘 선이 펜으로 쓰듯 그려짐","이 서명이 펜으로 쓰듯 그려지는 SVG 애니메이션","sig"],
  ["tool","GIF 만들기·줄이기","GIF","영상·코드 애니를 GIF로, 용량 줄이기","이 mp4 GIF로 바꾸고 5MB 아래로 줄여줘","gif"],
  ["tool","앱 화면 애니","App animation","앱에서 아래 시트가 올라오는 제스처 움직임","앱에서 아래 시트가 스프링처럼 올라오는 애니메이션","expo"],
  ["tool","릴스 규격 내보내기","Reel export","가로 영상을 1080×1920으로, 가려지는 영역 점검","이 영상 릴스 규격 1080×1920으로 뽑아줘, 위 20%엔 글씨 안 걸리게","reel"],
];


// ── 카드마다 붙는 전체 프롬프트 ──
const MOTION = {
  type: "글자는 단어·줄 단위로 0.05~0.2초 간격을 두고 차례로 나오게",
  number: "숫자는 내가 준 값 그대로 쓰고 절대 바꾸지 않기. 차오르는 시간은 1~1.5초",
  click: "커서·클릭·체크는 한 번에 하나씩. 눌리는 순간 0.1초 살짝 작아졌다 돌아오게",
  screen: "창·카드는 실제 앱 화면처럼. 글자 자리는 회색 바로 채워도 됨",
  transition: "전환은 0.3~0.5초 안에 끝내기. 장면 하나는 1.5~3초",
  bg: "배경은 10초 이상 끊김 없이 반복되게, 위에 올라갈 글씨보다 눈에 덜 띄게",
  "3d": "회전·카메라 이동은 천천히, 한 바퀴에 4초 이상",
  logo: "등장은 1.5초 안에 끝내고, 마지막에 로고가 또렷하게 멈추게",
};
function originalPrompt([cat, name, term, what, say]) {
  const head = `${name}(${term})`;
  if (MOTION[cat]) return `${head} 효과 만들어줘.

[원하는 것]
${say}

[효과 설명]
${what}

[내용]
- 넣을 글·숫자: [여기에 내 문구]
- 화면 크기: [1080×1920 세로 / 1080×1350 캐러셀 / 1920×1080 가로] 중 하나
- 색: 배경 [색], 강조색 [색] 1개만

[움직임]
- ${MOTION[cat]}
- 들어올 땐 ease-out(빠르게 시작해서 천천히 멈춤), 0.4~0.6초
- 다 나온 뒤 2초 이상 멈춰서 읽을 시간 주기

[지킬 것]
- 세로 영상이면 위 20%(1080×1920 기준 y 0~384)에는 글씨·로고 두지 않기
- 다 만들면 처음·중간·끝 스틸 3장 먼저 보여주기`;
  if (cat === "format") return `${head} 형식으로 영상 한 편 만들어줘.

[원하는 것]
${say}

[재료]
- 주제·대본: [여기에]
- 길이: [15 / 30 / 60]초
- 화면 크기: 1080×1920 세로
- 쓸 사진·촬영본: [파일 경로, 없으면 비워두기]

[진행 순서]
1. 장면을 번호 표로 먼저 짜서 보여주기(시간 · 화면 · 자막)
2. 내가 OK하면 그때 만들기
3. 완성되면 장면별 스틸 1장씩 보여주기

[지킬 것]
- 위 20%에는 글씨 두지 않기
- 촬영본은 자르거나 색 보정하지 말고 그대로 쓰기
- 숫자·이름은 내가 준 그대로`;
  if (cat === "sound") return `${head}: ${say}

[재료]
- 영상 파일: [경로]

[기준]
- 효과음은 장면 바뀌는 순간·클릭 순간에만, 같은 소리 연타 금지
- 말소리가 항상 제일 잘 들리게, 효과음·음악은 그보다 작게
- 끝나면 넣은 위치를 시간표(초 · 소리 · 이유)로 보여주기`;
  if (cat === "plan") return `${head}: ${say}

[대상]
[영상 파일 / 코드 / 화면 캡처 중 하나 첨부]

[받고 싶은 것]
1. 문제점 목록(중요한 것부터)
2. 고친 버전, 또는 바로 붙여넣을 수 있는 프롬프트
3. 왜 그렇게 바꿨는지 한 줄씩`;
  return `${head}로 작업해줘.

[원하는 것]
${say}

[진행]
- 처음 쓰는 거면 설치부터 순서대로 알려주기
- 명령어는 복붙할 수 있게 한 줄씩
- 끝나면 결과 파일 경로랑 미리보기 1장 보여주기`;
}

export const dictionary = records.map((row) => {
  const [category, name, english, description, request, id, recommended] = row;
  return {
    id, category, name, english, description, request,
    recommended: Boolean(recommended),
    prompt: originalPrompt(row),
    demo: demos[id],
  };
});

// 숫자와 문자 데모는 화면에 보이는 무대에서만 갱신한다.
export function updateNumbers(stage, elapsed) {
  const progress = (elapsed % 3000) / 3000;
  const eased = 1 - (1 - Math.min(1, progress / 0.6)) ** 3;
  for (const counter of stage.querySelectorAll("[data-odo]")) {
    counter.textContent = Math.round(Number(counter.dataset.odo) * eased).toLocaleString();
  }
  for (const gauge of stage.querySelectorAll("[data-gauge]")) {
    const total = Number(gauge.dataset.gauge);
    const fill = Math.max(0, Math.min(1, (progress - 0.05) / 0.55, (1 - progress) / 0.1));
    gauge.textContent = Math.round(total * fill) + "/" + total;
  }
  for (const counter of stage.querySelectorAll("[data-cd]")) {
    counter.textContent = 3 - Math.floor(progress * 3);
  }
  for (const step of stage.querySelectorAll("[data-step]")) {
    const phase = (elapsed % 4000) / 4000;
    const count = phase >= 0.95 ? 0 : [0.1, 0.25, 0.4, 0.55].filter(x => phase > x).length;
    step.textContent = count + "/" + step.dataset.step;
    step.parentNode.querySelectorAll("[data-pip]").forEach((dot, index) => {
      dot.style.background = index < count ? "var(--acc)" : "var(--mute)";
    });
  }
  for (const fps of stage.querySelectorAll("[data-fps]")) {
    const low = Math.floor(elapsed / 400) % 6 === 3;
    fps.textContent = low ? "24" : "60";
    fps.style.color = low ? "var(--acc)" : "";
  }
  for (const display of stage.querySelectorAll("[data-ascii]")) {
    const chars = " .:-=+*#%@";
    const time = elapsed / 400;
    let output = "";
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < 14; x++) {
        const wave = (Math.sin(x * 0.5 + time) + Math.cos(y * 0.6 - time) + 2) / 4;
        output += chars[Math.min(9, Math.floor(wave * 10))];
      }
      output += "\n";
    }
    display.textContent = output;
  }
}
