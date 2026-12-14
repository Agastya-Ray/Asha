// Made by .shots/bake.py from Agastya's ChatGPT art (asset pack 2). Each pose is a wingless body picture of w x h;
// wings: the 1024px wing frames' box as [left, top, size] in fractions of the pose (size of the width), plus an optional tilt in degrees.
// faces: where the mouth and blink overlays sit on idle and talk, as [left, top, width, height] fractions.
export const POSE_BOX: Record<string, { w: number; h: number; wings?: number[] }> = {
  happy: { w: 1050, h: 1400, wings: [-0.041, -0.0157, 1.1364] },
  thinking: { w: 1065, h: 1400, wings: [-0.0397, -0.0084, 1.0993] },
  asking: { w: 1066, h: 1400, wings: [-0.0814, -0.0261, 1.1458] },
  talk: { w: 1064, h: 1400, wings: [-0.025, 0.0078, 1.0596] },
  sad: { w: 1057, h: 1400, wings: [-0.041, -0.0014, 1.091] },
  shy: { w: 1055, h: 1400, wings: [-0.0586, -0.0161, 1.132] },
  yawn: { w: 1064, h: 1400, wings: [-0.0638, -0.0256, 1.1456] },
  wave: { w: 1062, h: 1400, wings: [-0.0466, -0.0109, 1.11] },
  jump: { w: 1050, h: 1400, wings: [-0.0737, -0.0159, 1.1361] },
  fly: { w: 1316, h: 1400, wings: [-0.0637, -0.4465, 1.4406] },
  point: { w: 1120, h: 1400, wings: [-0.1186, -0.0166, 1.0658] },
  sit: { w: 1317, h: 1400, wings: [-0.2468, -0.1856, 1.3432] },
  blush: { w: 1062, h: 1400, wings: [-0.0585, -0.0173, 1.1269] },
  tired: { w: 1062, h: 1400, wings: [-0.0469, -0.0043, 1.0926] },
  stretch: { w: 1071, h: 1400, wings: [-0.1239, -0.065, 1.2421] },
  flower: { w: 1061, h: 1400, wings: [-0.0752, -0.0363, 1.1782] },
  book: { w: 1237, h: 1400, wings: [-0.1723, -0.1307, 1.3639] },
  bag: { w: 1054, h: 1400, wings: [-0.0673, -0.0159, 1.1318] },
  idle: { w: 996, h: 1400, wings: [-0.0962, -0.0166, 1.1994] },
  behind: { w: 997, h: 1400, wings: [-0.0489, -0.0166, 1.1982] },
  butterfly: { w: 996, h: 1400, wings: [-0.0113, -0.0166, 1.1994] },
  wakeup: { w: 996, h: 1400, wings: [-0.1042, -0.0166, 1.1994] },
  heart: { w: 997, h: 1400, wings: [-0.0981, -0.0166, 1.1982] },
  idea: { w: 996, h: 1400, wings: [-0.0912, -0.0166, 1.1994] },
  worried: { w: 997, h: 1400, wings: [-0.0941, -0.0166, 1.1982] },
  flyside: { w: 1100, h: 846, wings: [0.05, -0.2351, 0.7, -10] },
  sleep: { w: 1400, h: 964 },
  flyup: { w: 1360, h: 1400 },
};

export const FACE_BOX: Record<string, number[]> = {
  "idle-blink": [0.26229, 0.22279, 0.4733, 0.14877],
  "idle-mouth-half": [0.47242, 0.3701, 0.09282, 0.0479],
  "idle-mouth-open": [0.47242, 0.3701, 0.09282, 0.0479],
  "talk-blink": [0.29799, 0.19986, 0.41177, 0.14011],
  "talk-mouth-closed": [0.48422, 0.33997, 0.07767, 0.04908],
  "talk-mouth-half": [0.48422, 0.33997, 0.07767, 0.04908],
};
