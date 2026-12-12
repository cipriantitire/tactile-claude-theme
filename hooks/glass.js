// Glass bubbles: liquid glass that keeps the words readable.
// Drawn in nine slices so the 12 point corners hold at any size. The light comes from one lamp above left, as everywhere
// in Tactile: a bright rim that peaks at the top-left corner, a faint one at the bottom right, a soft sheen down the top.
// Your plate keeps its own solid lit colour, so its words keep their contrast. Claude's reply is clear glass over the
// frosted screen, where the app's own plain text already sits.

const BOX = 'M12 0H36A12 12 0 0 1 48 12V36A12 12 0 0 1 36 48H12A12 12 0 0 1 0 36V12A12 12 0 0 1 12 0Z'
// The sheen fades down the top slice in three steps (a path has no gradient).
const BAND = (h) => `M12 0H36A12 12 0 0 1 48 12V${h}H0V12A12 12 0 0 1 12 0Z`

/** The nine-slice drawing: `body` is the plate's colour name, or null for clear glass. */
export function glassFill(body) {
  return {
    vector: {
      viewBox: 48,
      slice: 16,
      paths: [
        { d: BOX, color: body ?? 'rgba(255,255,255,0.045)' },
        { d: BAND(5), color: 'rgba(255,255,255,0.05)' },
        { d: BAND(9), color: 'rgba(255,255,255,0.035)' },
        { d: BAND(14), color: 'rgba(255,255,255,0.025)' },
        // A hairline in shadow keeps a light plate's edge on a light screen.
        { d: 'M0.5 12A11.5 11.5 0 0 1 12 0.5H36A11.5 11.5 0 0 1 47.5 12V36A11.5 11.5 0 0 1 36 47.5H12A11.5 11.5 0 0 1 0.5 36Z', strokeWidth: 1, color: 'rgba(0,0,0,0.16)' },
        { d: 'M1.5 12A10.5 10.5 0 0 1 12 1.5H36A10.5 10.5 0 0 1 46.5 12', strokeWidth: 1, color: 'rgba(255,255,255,0.26)' },
        { d: 'M1.5 15V12A10.5 10.5 0 0 1 12 1.5H15', strokeWidth: 1, color: 'rgba(255,255,255,0.5)' },
        { d: 'M1.5 36A10.5 10.5 0 0 0 12 46.5H36A10.5 10.5 0 0 0 46.5 36', strokeWidth: 1, color: 'rgba(255,255,255,0.1)' },
        { d: 'M33 46.5H36A10.5 10.5 0 0 0 46.5 36V33', strokeWidth: 1, color: 'rgba(255,255,255,0.24)' },
      ],
    },
  }
}
