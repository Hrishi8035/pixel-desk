import { useEffect, useRef } from "react";
export const colors = [
  "#ffca36",
  "#ff805c",
  "#41d5ad",
  "#ff759e",
  "#ffb43e",
  "#69c8ff",
  "#479aff",
  "#ac86f6",
];
const ink = "#201a36",
  white = "#fff5db",
  skin = "#d88758",
  hair = "#48283a",
  teal = "#51f0c3";
export function Art({
  pose = -1,
  tint = "#ff8058",
  motion = "Normal",
  wet = false,
  night = false,
}: {
  pose?: number;
  tint?: string;
  motion?: string;
  wet?: boolean;
  night?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    let f = 0;
    function draw() {
      const wave = Math.sin(f * 0.42),
        b = Math.round(wave * 2);
      const r = (x: number, y: number, w: number, h: number, c: string) => {
        ctx.fillStyle = c;
        ctx.fillRect(Math.round(x), Math.round(y), w, h);
      };
      function box(x: number, y: number, w: number, h: number, c: string) {
        r(x - 1, y, w + 2, h, ink);
        r(x, y - 1, w, h + 2, ink);
        r(x, y, w, h, c);
      }
      function line(
        x: number,
        y: number,
        X: number,
        Y: number,
        w: number,
        c: string,
      ) {
        for (let i = 0; i <= 30; i++)
          r(
            x + ((X - x) * i) / 30 - w / 2,
            y + ((Y - y) * i) / 30 - w / 2,
            w,
            w,
            c,
          );
      }
      function person() {
        const bend = pose === 2 ? b * 4 : 0,
          squat = pose === 4 || pose === 0 ? 5 - b * 2 : 0;
        let x = 60 + bend,
          y = 36 + squat;
        r(39, 75, 43, 2, "#36224045");
        for (const d of [-1, 1]) {
          const k = 60 + d * (7 + squat),
            u = 60 + d * 9;
          line(60 + d * 4, 52 + squat, k, 62 + squat / 2, 8, ink);
          line(k, 62 + squat / 2, u, 72, 7, ink);
          line(60 + d * 4, 52 + squat, k, 62 + squat / 2, 6, "#434175");
          line(k, 62 + squat / 2, u, 72, 5, "#373569");
          box(u - 4, 71, 9, 4, "#ed505c");
          r(u - 4, 74, 9, 1, white);
        }
        line(60, 49 + squat, x, y, 19, ink);
        line(60, 49 + squat, x, y, 17, white);
        for (const d of [-1, 1]) {
          let ax = x + 9 * d,
            ay = y + 2 + (pose === 1 ? b : 0),
            ex = ax + 6 * d,
            ey = ay + 9,
            hx = ex - 5 * d,
            hy = ey + 4;
          if (pose === 0 || (pose === 2 && d === 1)) {
            ey = ay - 7 + b;
            hy = ey - 10;
            hx = ex + (pose === 2 ? -8 : d * 3);
          }
          if (pose === 3) {
            hx = ex + 2 * b;
            hy = ey - 11 + Math.round(4 * Math.cos(f * 0.42));
          }
          if (pose === 6 && d === 1) {
            hx = x + 6;
            hy = y - 6 + b;
            ey = y + 4;
          }
          if (pose === 7) {
            hy += b;
            hx += d * 5;
          }
          line(ax, ay, ex, ey, 6, ink);
          line(ex, ey, hx, hy, 5, ink);
          line(ax, ay, ex, ey, 4, skin);
          line(ex, ey, hx, hy, 3, skin);
          line(ax, ay, ax + d * 2, ay + (ey > ay ? 3 : -3), 6, white);
        }
        x += pose === 1 ? b * 2 : 0;
        y -= 11;
        box(x - 8, y - 8, 17, 16, skin);
        r(x - 10, y - 7, 21, 9, hair);
        r(x - 8, y - 10, 17, 6, hair);
        r(x - 6, y - 12, 12, 4, hair);
        r(x - 6, y - 3, 13, 6, skin);
        r(x - 2, y - 5, 5, 3, hair);
        for (const d of [-1, 1]) {
          r(x + 4 * d - 2, y, 5, 4, white);
          r(x + 4 * d + (pose === 5 ? b : 0) - 1, y, 2, 4, ink);
        }
        r(x - 2, y + 5, 5, 1, hair);
        if (pose === 6) {
          box(x + 4, y + 4 + b, 7, 8, "#89e7ff");
          r(x + 4, y + 4 + b, 7, 2, white);
          r(x + 8, y + 10 + b, 4, 3, skin);
        }
      }
      ctx.clearRect(0, 0, 120, 80);
      if (pose >= 0) {
        ctx.save();
        if (pose === 5) {
          ctx.translate(60, 40);
          ctx.scale(3.5, 3.5);
          ctx.translate(-60, -25);
        }
        person();
        ctx.restore();
        f++;
        return;
      }
      r(0, 0, 120, 80, "#262651");
      for (let i = 0; i < 120; i += 8) r(i, 0, 1, 80, "#30305c");
      box(5, 4, 89, 55, "#bd7556");
      r(7, 6, 85, 50, night ? "#363869" : wet ? "#879bc1" : "#69b5f8");
      for (let i = 0; i < 5; i++)
        r(7, 31 + i * 5, 85, 5, night ? "#64518a" : "#a1d1ff");
      r(70, 12, 12, 8, "#ffdc76");
      r(72, 10, 8, 12, "#ffdc76");
      if (night) r(69, 9, 10, 10, "#363869");
      for (let i = 0; i < 3; i++) {
        let u = 10 + i * 25 + b,
          v = 16 + (i % 2) * 10;
        r(u, v, 17, 2, white);
        r(u + 4, v - 2, 10, 2, white);
        r(u + 6, v - 4, 5, 2, white);
      }
      for (let i = 0; i < 12; i++) {
        let h = 5 + ((i * 11) % 16);
        r(7 + i * 7, 56 - h, 7, h, "#50558a");
        r(8 + i * 7, 57 - h, 2, 2, i % 3 ? "#838acf" : "#ffd289");
      }
      if (wet)
        for (let i = 0; i < 25; i++)
          r(8 + ((i * 13) % 82), 7 + ((i * 11 + f * 3) % 45), 1, 3, "#deedff");
      r(46, 5, 2, 51, "#97544f");
      r(5, 56, 90, 2, "#f3a676");
      r(105, 42, 2, 30, "#9e8dab");
      r(100, 70, 13, 2, "#bbb3ce");
      r(101, 35, 10, 3, "#ffe392");
      r(99, 38, 14, 8, "#ffd052");
      r(100, 46, 12, 1, white);
      r(0, 72, 120, 8, "#8c4945");
      r(0, 72, 120, 3, "#ee9965");
      for (let i = -1; i < 2; i++)
        line(13, 65, 13 + i * 5, 55 + Math.abs(i) * 4, 4, i ? teal : "#29bf99");
      box(8, 65, 11, 6, "#ee5d66");
      box(87, 65, 8, 6, white);
      r(95, 66, 3, 4, white);
      r(96, 67, 1, 2, ink);
      r(89, 59 + b, 1, 4, "#afa2bc");
      let y = pose === -3 ? 36 + b : pose === -4 ? 39 : 34 + Math.round(wave);
      box(43, 51, 34, 18, "#944662");
      box(59, y - 7, 2, 8, "#724256");
      box(57, y - 10, 6, 5, "#ffd757");
      box(40, y + 6, 40, 13, "#cb5053");
      box(43, y, 34, 23, tint);
      r(44, y, 32, 2, "#ffce94");
      r(44, y + 20, 32, 3, "#d75345");
      for (let d of [-1, 1]) {
        let x = 56 + d * 8;
        r(x, y + 6, 8, pose === -4 || f % 30 === 15 ? 1 : 9, white);
        if (pose !== -4 && f % 30 !== 15) r(x + 3, y + 9, 4, 6, ink);
        box(57 + d * 15, 62 + (pose === -1 ? d * (f % 2) * 2 : 0), 6, 6, tint);
      }
      r(57, y + 17, 6, 1, ink);
      box(46, 57, 28, 13, "#989cce");
      r(46, 57, 28, 1, "#dedbfe");
      r(58, 62, 4, 4, white);
      r(43, 70, 34, 2, "#d4d2ec");
      if (pose === -4) {
        for (let i = 0; i < 3; i++) {
          r(80 + i * 4, 28 - i * 4 + b, 4, 1, white);
          r(82 + i * 4, 29 - i * 4 + b, 1, 1, white);
          r(80 + i * 4, 30 - i * 4 + b, 4, 1, white);
        }
      }
      if (pose === -3 || pose === -5) {
        box(80, 19 + b, 13, 16, white);
        if (pose === -5) {
          line(83, 23 + b, 89, 29 + b, 2, "#e94c51");
          line(89, 23 + b, 83, 29 + b, 2, "#e94c51");
        } else {
          r(85, 21 + b, 3, 7, "#e94c51");
          r(85, 30 + b, 3, 3, "#e94c51");
        }
      }
      if (pose === -6)
        for (let i = 0; i < 18; i++)
          r(10 + ((i * 19) % 100), (i * 13 + f * 2) % 60, 2, 3, colors[i % 8]);
      f++;
    }
    draw();
    if (motion === "Still") return;
    let id = setInterval(draw, motion === "Low" ? 500 : 160);
    return () => clearInterval(id);
  }, [pose, tint, motion, wet, night]);
  return <canvas ref={ref} width="120" height="80" />;
}
