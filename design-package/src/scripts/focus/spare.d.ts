// The second address of each object module; see board.ts.
declare module '*.ts?spare' {
  export const object: import('../objects/types.ts').PaperObject;
}
