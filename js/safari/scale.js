// How far apart everything on the island lies. Places are written as on the island of version 1.09 and spread out from the middle; buildings, people and Moki keep their size.
export const K = 1.3;
export const spread = ([x, z]) => [Math.round(x * K * 10) / 10, Math.round(z * K * 10) / 10];
