// Decorative illustrations only. No dimensions or fit claims.
const lines = {
  history: 'M3 11a9 9 0 1 1 2 7M3 4v7h6M12 7v5l3 2',
  plus: 'M5 12h14M12 5v14',
  send: 'M12 20V4m-7 7 7-7 7 7',
  arrow: 'M5 19 19 5M6 5h13v13',
  shield: 'M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6zM8.5 12l2.5 2.5 4.5-5',
  file: 'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
  book: 'M12 6C8 3 5 4 2 4v15c3 0 6-1 10 2 4-3 7-2 10-2V4c-3 0-6-1-10 2v15',
  phone: 'M6 3H4a1 1 0 0 0-1 1c0 9 8 17 17 17a1 1 0 0 0 1-1v-4l-5-2-2 2a15 15 0 0 1-6-6l2-2-2-5H6',
};
export function SelectionIcon({ name }: { name: keyof typeof lines }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={lines[name]} />
    </svg>
  );
}

export function ConnectorDrawing() {
  return (
    <svg
      className="selection-blueprint"
      viewBox="0 0 410 178"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <g opacity=".44" strokeWidth=".85">
        <path
          d="M9 171 397 14M48 94 227 167M152 15l206 84M70 155l78-32m151-61 100-41"
          strokeDasharray="5 5"
        />
        <path d="M88 137v-32m-7 7h14M330 125V98m-7 7h14M240 15h38m-26-8v16M130 29v21m-7-14h14" />
        <path d="M221 162 357 107M214 153l12 14m124-70 13 16m-120 37 85-34" />
      </g>
      <g transform="translate(289 63) skewY(22) scale(.84 1)">
        <rect x="-29" y="-28" width="58" height="56" rx="6" fill="var(--draw-mid)" />
        <rect x="-23" y="-22" width="46" height="44" rx="4" fill="var(--draw-light)" />
      </g>
      <path d="m224 62 58-24 19 8 12 11v40l-57 24z" fill="var(--draw-mid)" />
      <path d="m218 53 51-21 41 17-53 21z" fill="var(--draw-light)" />
      <path d="m257 70 53-21v47l-53 22z" fill="var(--draw-deep)" />
      <path d="m275 70 29-12v29l-29 12z" fill="var(--draw-mid)" />
      {Array.from({ length: 6 }, (_, i) => (
        <path key={i} d={`M${279 + i * 4} ${74 - i * 1.6}v16`} strokeWidth=".9" />
      ))}
      {Array.from({ length: 10 }, (_, i) => (
        <g
          key={i}
          transform={`translate(${246 - i * 4.6} ${73 + i * 1.86}) skewY(22) scale(.84 1)`}
        >
          <circle r={i % 2 ? 41 : 43} fill={i % 2 ? 'var(--draw-deep)' : 'var(--draw-mid)'} />
          <circle r="39" opacity=".55" />
        </g>
      ))}
      <g transform="translate(209 88) skewY(22) scale(.84 1)">
        <path d="M-53-18-30-48H29L54-16V19L29 49H-30L-53 18z" fill="var(--draw-mid)" />
        <circle r="42" fill="var(--draw-light)" />
      </g>
      {[183, 176, 170].map((x, i) => (
        <g key={x} transform={`translate(${x} ${98 + i * 2.6}) skewY(22) scale(.84 1)`}>
          <rect
            x="-56"
            y="-53"
            width="112"
            height="106"
            rx="15"
            fill={i === 2 ? 'var(--draw-light)' : 'var(--draw-mid)'}
          />
          {i === 2 && (
            <>
              <rect x="-52" y="-49" width="104" height="98" rx="12" />
              {[
                [-41, -38],
                [41, -38],
                [-41, 38],
                [41, 38],
              ].map(([cx, cy]) => (
                <g key={cx + ':' + cy}>
                  <circle cx={cx} cy={cy} r="6" fill="var(--draw-mid)" />
                  <circle cx={cx} cy={cy} r="3.5" />
                </g>
              ))}
              <circle r="40" fill="var(--draw-mid)" />
              <circle r="36" fill="var(--draw-light)" />
              <rect x="-28" y="-24" width="56" height="49" rx="4" fill="var(--draw-mid)" />
              <path d="M-23-19H23V10H14V16H8V21H-8V16H-14V10H-23Z" fill="var(--draw-deep)" />
              <path d="M-23 10l9-9h36M-14 1v-19M-14 10h4v4H9v-4h5" />
              {Array.from({ length: 8 }, (_, j) => (
                <path key={j} d={`M${j * 4 - 16} -18v9l4-2v-7`} strokeWidth="1.15" />
              ))}
              <path d="M-25 19h7m36 0h7" strokeWidth="3.5" stroke="var(--draw-accent)" />
            </>
          )}
        </g>
      ))}
      <g transform="translate(93 134) skewY(22) scale(.84 1)" strokeWidth="1.1">
        <ellipse rx="38" ry="36" opacity=".7" fill="var(--draw-light)" />
        <ellipse rx="33" ry="31" opacity=".9" fill="var(--draw-bg)" />
        <ellipse rx="35.5" ry="33.5" opacity=".5" strokeDasharray="3 2" />
      </g>
      <path d="M36 157 137 116m161-65 78-32" strokeDasharray="6 4" opacity=".7" />
    </svg>
  );
}

export function ExampleDrawing({ brand }: { brand: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 76 72"
      width="76"
      height="72"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {brand === 'fuzuki' ? (
        <g transform="translate(4 2)">
          <path d="M3 26 19 17l49 10-16 9z" fill="var(--draw-mid)" />
          <path d="M52 36 68 27v20L52 56z" fill="var(--draw-deep)" />
          <g transform="matrix(1 .21 0 1 3 26)">
            <rect width="50" height="21" rx="2" fill="var(--draw-light)" />
            {[4, 20].map((x) => (
              <g key={x} transform={`translate(${x} 4)`}>
                <path d="M0 0h13v9h-3v3H3V9H0z" fill="var(--draw-deep)" />
                <path d="M3 1v3m3-3v3m3-3v3" />
              </g>
            ))}
            <rect x="37" y="7" width="10" height="6" fill="var(--draw-mid)" />
          </g>
          <path d="m7 24 1-12 14-8 47 10-1 13M8 12l47 10 14-8M55 22v10M9 14l45 10" />
        </g>
      ) : brand === 'murr' ? (
        <g transform="rotate(-34 38 36)">
          <path d="M2 31h21v10H2" fill="var(--draw-mid)" />
          <path d="M14 27h9v18h-9zm9-4h22v26H23z" fill="var(--draw-light)" />
          <path d="M18 28v16m10-16v16m5-16v16m5-16v16" />
          <rect x="43" y="20" width="15" height="32" rx="3" fill="var(--draw-mid)" />
          <path d="M47 22v28m4-28v28m4-28v28" />
          <path d="M58 24h8v24h-8" fill="var(--draw-light)" />
          <ellipse cx="66" cy="36" rx="7.5" ry="12" fill="var(--draw-mid)" />
          {(
            [
              [-3, -4],
              [3, -4],
              [-3, 4],
              [3, 4],
              [0, 0],
            ] as const
          ).map(([x, y]) => (
            <circle key={x + ':' + y} cx={66 + x} cy={36 + y} r="1" fill="currentColor" />
          ))}
        </g>
      ) : (
        <g>
          <ellipse cx="38" cy="61" rx="17" ry="5" fill="var(--draw-mid)" />
          <path d="M33 43h10v16q-5 3-10 0z" fill="var(--draw-light)" />
          {['var(--draw-mid)', '#75cfa4', '#f9cb62', '#f38e81'].map((fill, i) => (
            <g key={fill} transform={`translate(38 ${40 - i * 10})`}>
              <path d="M-12 0h24v9a12 3 0 0 1-24 0z" fill={fill} />
              <ellipse rx="12" ry="3" fill="var(--draw-light)" />
              <path d="M-7 4v5" stroke="white" strokeWidth="2" />
            </g>
          ))}
          <path d="m18 16-6-3m5 9H9m9 6-6 3m46-15 6-3m-5 9h8m-9 6 6 3" />
        </g>
      )}
    </svg>
  );
}
