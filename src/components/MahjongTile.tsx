import React from 'react';
import { TileInstance } from '../mahjong/types';
import { getNumber, getSuit, tileToZhName } from '../mahjong/tiles';

export type TileSize = 'xs' | 'sm' | 'md' | 'lg';

interface MahjongTileProps {
  tile?: TileInstance;
  faceDown?: boolean;
  rotated?: boolean;
  size?: TileSize;
  highlight?: 'win' | 'dora' | 'none';
  className?: string;
}

const COLOR_INK = '#192234';
const COLOR_RED = '#c81e2e';
const COLOR_GREEN = '#156b3a';
const COLOR_BLUE = '#1a3f7a';

function PinCircle({
  cx,
  cy,
  r,
  color,
}: {
  cx: number;
  cy: number;
  r: number;
  color: string;
}) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={color} />
      <circle cx={cx} cy={cy} r={r * 0.7} fill="#fcf9f0" />
      <circle cx={cx} cy={cy} r={r * 0.48} fill={color} />
      <circle cx={cx} cy={cy} r={r * 0.2} fill="#fcf9f0" />
    </g>
  );
}

function OnePinArt() {
  const cx = 30;
  const cy = 42;
  const petals = 8;
  return (
    <g>
      {/* Outer ornate ring */}
      <circle cx={cx} cy={cy} r={21} fill={COLOR_BLUE} />
      <circle cx={cx} cy={cy} r={18.2} fill="#fcf9f0" />
      <circle cx={cx} cy={cy} r={16.5} fill={COLOR_GREEN} />
      <circle cx={cx} cy={cy} r={13.2} fill="#fcf9f0" />
      {/* 8 chrysanthemum petals */}
      {Array.from({ length: petals }).map((_, i) => {
        const angle = (i * 360) / petals;
        return (
          <ellipse
            key={i}
            cx={cx}
            cy={cy - 8.2}
            rx={2.3}
            ry={4.2}
            fill={i % 2 === 0 ? COLOR_RED : COLOR_GREEN}
            transform={`rotate(${angle} ${cx} ${cy})`}
          />
        );
      })}
      {/* Center red core */}
      <circle cx={cx} cy={cy} r={6.2} fill={COLOR_RED} />
      <circle cx={cx} cy={cy} r={3.2} fill="#fcf9f0" />
      <circle cx={cx} cy={cy} r={1.8} fill={COLOR_RED} />
    </g>
  );
}

function BambooStick({
  x,
  y,
  h,
  color,
  angle = 0,
}: {
  x: number;
  y: number;
  h: number;
  color: string;
  angle?: number;
}) {
  const w = 6.4;
  const hw = w / 2;
  const midY = y + h / 2;
  return (
    <g transform={angle ? `rotate(${angle} ${x} ${midY})` : undefined}>
      {/* Top node */}
      <rect x={x - hw} y={y} width={w} height={h} rx={3.1} fill={color} />
      {/* Subtle ivory highlight line */}
      <line
        x1={x}
        y1={y + 2.2}
        x2={x}
        y2={y + h - 2.2}
        stroke="#fcf9f0"
        strokeWidth={1.2}
        strokeLinecap="round"
        opacity={0.75}
      />
      {/* Bamboo center joint ring */}
      <rect x={x - hw - 0.6} y={midY - 1.3} width={w + 1.2} height={2.6} rx={1} fill={color} />
      <line x1={x - hw + 0.5} y1={midY} x2={x + hw - 0.5} y2={midY} stroke="#fcf9f0" strokeWidth={0.9} />
    </g>
  );
}

function OneSouPeacockArt() {
  return (
    <g>
      {/* Stylized traditional Japanese 1-sou peacock */}
      {/* Tail fan */}
      <path
        d="M17 62 C13 46, 17 30, 30 22 C43 30, 47 46, 43 62 Z"
        fill={COLOR_GREEN}
        opacity={0.18}
      />
      {/* Tail feathers */}
      <path d="M30 56 L17 67 L22 48 Z" fill={COLOR_GREEN} />
      <path d="M30 56 L43 67 L38 48 Z" fill={COLOR_GREEN} />
      <path d="M30 55 L24 70 L30 66 L36 70 Z" fill={COLOR_BLUE} />
      {/* Red wing accents */}
      <path d="M21 44 C18 52, 21 60, 27 62 C25 54, 25 48, 28 43 Z" fill={COLOR_RED} />
      <path d="M39 44 C42 52, 39 60, 33 62 C35 54, 35 48, 32 43 Z" fill={COLOR_RED} />
      {/* Body */}
      <ellipse cx={30} cy={47} rx={7.5} ry={11} fill={COLOR_GREEN} />
      <ellipse cx={30} cy={48} rx={4} ry={7} fill="#fcf9f0" opacity={0.85} />
      <ellipse cx={30} cy={49} rx={2.5} ry={4.8} fill={COLOR_RED} />
      {/* Neck & Head */}
      <path d="M26 38 C25 29, 27 21, 32 20 C35 20, 36 24, 34 29 C33 32, 34 36, 34 38 Z" fill={COLOR_GREEN} />
      <circle cx={31.5} cy={22.5} r={5} fill={COLOR_GREEN} />
      {/* Crest feathers */}
      <path d="M31 18 L28 11 M33 18 L34 11 M35 19 L39 14" stroke={COLOR_RED} strokeWidth={1.6} strokeLinecap="round" />
      <circle cx={28} cy={11} r={1.3} fill={COLOR_RED} />
      <circle cx={34} cy={11} r={1.3} fill={COLOR_RED} />
      <circle cx={39} cy={14} r={1.3} fill={COLOR_RED} />
      {/* Eye & Beak */}
      <circle cx={30} cy={22} r={1.4} fill="#fcf9f0" />
      <circle cx={29.7} cy={22} r={0.75} fill={COLOR_INK} />
      <path d="M26.8 22.5 L21.5 24 L27 25.3 Z" fill="#d97706" />
      {/* Feet */}
      <path d="M27 64 L25 71 M33 64 L35 71" stroke="#b45309" strokeWidth={1.6} strokeLinecap="round" />
    </g>
  );
}

function RedGemDot() {
  return (
    <g>
      <circle cx={49} cy={72} r={3.2} fill={COLOR_RED} />
      <circle cx={48.2} cy={71.2} r={1.1} fill="#fff" opacity={0.85} />
    </g>
  );
}

function TileFaceSvg({ tile }: { tile: TileInstance }) {
  const suit = getSuit(tile.id);
  const num = getNumber(tile.id);
  const isRed = Boolean(tile.isRed);

  if (suit === 'm') {
    const kanji = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'][num];
    return (
      <g>
        <text
          x={30}
          y={33}
          textAnchor="middle"
          fill={isRed ? COLOR_RED : COLOR_INK}
          fontSize={num === 1 ? 26 : 27}
          fontWeight={800}
          fontFamily="'Noto Serif JP', 'SimSun', serif"
        >
          {kanji}
        </text>
        <text
          x={30}
          y={67}
          textAnchor="middle"
          fill={COLOR_RED}
          fontSize={29}
          fontWeight={900}
          fontFamily="'Noto Serif JP', 'SimSun', serif"
        >
          萬
        </text>
        {isRed && <RedGemDot />}
      </g>
    );
  }

  if (suit === 'p') {
    const c = (defaultColor: string) => (isRed ? COLOR_RED : defaultColor);
    switch (num) {
      case 1:
        return <OnePinArt />;
      case 2:
        return (
          <g>
            <PinCircle cx={30} cy={25} r={10.5} color={c(COLOR_BLUE)} />
            <PinCircle cx={30} cy={59} r={10.5} color={c(COLOR_GREEN)} />
          </g>
        );
      case 3:
        return (
          <g>
            <PinCircle cx={18} cy={21} r={8.6} color={c(COLOR_BLUE)} />
            <PinCircle cx={30} cy={42} r={8.6} color={COLOR_RED} />
            <PinCircle cx={42} cy={63} r={8.6} color={c(COLOR_GREEN)} />
          </g>
        );
      case 4:
        return (
          <g>
            <PinCircle cx={19} cy={24} r={9.2} color={c(COLOR_BLUE)} />
            <PinCircle cx={41} cy={24} r={9.2} color={c(COLOR_GREEN)} />
            <PinCircle cx={19} cy={60} r={9.2} color={c(COLOR_GREEN)} />
            <PinCircle cx={41} cy={60} r={9.2} color={c(COLOR_BLUE)} />
          </g>
        );
      case 5:
        return (
          <g>
            <PinCircle cx={18} cy={21} r={8.2} color={c(COLOR_BLUE)} />
            <PinCircle cx={42} cy={21} r={8.2} color={c(COLOR_GREEN)} />
            <PinCircle cx={30} cy={42} r={8.2} color={COLOR_RED} />
            <PinCircle cx={18} cy={63} r={8.2} color={c(COLOR_GREEN)} />
            <PinCircle cx={42} cy={63} r={8.2} color={c(COLOR_BLUE)} />
            {isRed && <RedGemDot />}
          </g>
        );
      case 6:
        return (
          <g>
            <PinCircle cx={19} cy={19} r={8.0} color={c(COLOR_GREEN)} />
            <PinCircle cx={41} cy={19} r={8.0} color={c(COLOR_GREEN)} />
            <PinCircle cx={19} cy={46} r={8.0} color={COLOR_RED} />
            <PinCircle cx={41} cy={46} r={8.0} color={COLOR_RED} />
            <PinCircle cx={19} cy={65} r={8.0} color={COLOR_RED} />
            <PinCircle cx={41} cy={65} r={8.0} color={COLOR_RED} />
          </g>
        );
      case 7:
        return (
          <g>
            <PinCircle cx={16} cy={16} r={6.8} color={c(COLOR_GREEN)} />
            <PinCircle cx={30} cy={23} r={6.8} color={c(COLOR_GREEN)} />
            <PinCircle cx={44} cy={30} r={6.8} color={c(COLOR_GREEN)} />
            <PinCircle cx={19} cy={50} r={7.4} color={COLOR_RED} />
            <PinCircle cx={41} cy={50} r={7.4} color={COLOR_RED} />
            <PinCircle cx={19} cy={67} r={7.4} color={COLOR_RED} />
            <PinCircle cx={41} cy={67} r={7.4} color={COLOR_RED} />
          </g>
        );
      case 8:
        return (
          <g>
            {[16, 33.3, 50.6, 68].map((y, idx) => (
              <React.Fragment key={idx}>
                <PinCircle cx={20} cy={y} r={7.2} color={c(COLOR_BLUE)} />
                <PinCircle cx={40} cy={y} r={7.2} color={c(COLOR_BLUE)} />
              </React.Fragment>
            ))}
          </g>
        );
      case 9:
        return (
          <g>
            {[16, 30, 44].map((x) => (
              <PinCircle key={`t-${x}`} cx={x} cy={19} r={6.6} color={c(COLOR_BLUE)} />
            ))}
            {[16, 30, 44].map((x) => (
              <PinCircle key={`m-${x}`} cx={x} cy={42} r={6.6} color={COLOR_RED} />
            ))}
            {[16, 30, 44].map((x) => (
              <PinCircle key={`b-${x}`} cx={x} cy={65} r={6.6} color={c(COLOR_GREEN)} />
            ))}
          </g>
        );
    }
  }

  if (suit === 's') {
    const g = isRed ? COLOR_RED : COLOR_GREEN;
    switch (num) {
      case 1:
        return <OneSouPeacockArt />;
      case 2:
        return (
          <g>
            <BambooStick x={30} y={13} h={25} color={g} />
            <BambooStick x={30} y={46} h={25} color={g} />
          </g>
        );
      case 3:
        return (
          <g>
            <BambooStick x={30} y={13} h={24} color={g} />
            <BambooStick x={19} y={46} h={24} color={g} />
            <BambooStick x={41} y={46} h={24} color={g} />
          </g>
        );
      case 4:
        return (
          <g>
            <BambooStick x={20} y={13} h={25} color={g} />
            <BambooStick x={40} y={13} h={25} color={g} />
            <BambooStick x={20} y={46} h={25} color={g} />
            <BambooStick x={40} y={46} h={25} color={g} />
          </g>
        );
      case 5:
        return (
          <g>
            <BambooStick x={17} y={13} h={24} color={g} />
            <BambooStick x={43} y={13} h={24} color={g} />
            <BambooStick x={30} y={30} h={24} color={COLOR_RED} />
            <BambooStick x={17} y={47} h={24} color={g} />
            <BambooStick x={43} y={47} h={24} color={g} />
            {isRed && <RedGemDot />}
          </g>
        );
      case 6:
        return (
          <g>
            {[17, 30, 43].map((x) => (
              <React.Fragment key={x}>
                <BambooStick x={x} y={13} h={25} color={g} />
                <BambooStick x={x} y={46} h={25} color={g} />
              </React.Fragment>
            ))}
          </g>
        );
      case 7:
        return (
          <g>
            <BambooStick x={30} y={9} h={19} color={COLOR_RED} />
            {[17, 30, 43].map((x) => (
              <React.Fragment key={x}>
                <BambooStick x={x} y={32} h={19} color={g} />
                <BambooStick x={x} y={55} h={19} color={g} />
              </React.Fragment>
            ))}
          </g>
        );
      case 8:
        return (
          <g>
            {/* Classic Japanese 8s: outer vertical + inner M/W angled green bamboo */}
            <BambooStick x={14} y={12} h={25} color={g} />
            <BambooStick x={46} y={12} h={25} color={g} />
            <BambooStick x={24} y={13} h={24} color={g} angle={-22} />
            <BambooStick x={36} y={13} h={24} color={g} angle={22} />
            <BambooStick x={14} y={47} h={25} color={g} />
            <BambooStick x={46} y={47} h={25} color={g} />
            <BambooStick x={24} y={47} h={24} color={g} angle={22} />
            <BambooStick x={36} y={47} h={24} color={g} angle={-22} />
          </g>
        );
      case 9:
        return (
          <g>
            {[10, 32.5, 55].map((y) => (
              <React.Fragment key={y}>
                <BambooStick x={17} y={y} h={19} color={g} />
                <BambooStick x={30} y={y} h={19} color={COLOR_RED} />
                <BambooStick x={43} y={y} h={19} color={g} />
              </React.Fragment>
            ))}
          </g>
        );
    }
  }

  // Honors (z: 1..7 -> 東南西北白發中)
  if (num === 5) {
    // Authentic Japanese Riichi 白 (Haku): pure clean ivory face with ultra-subtle recessed sheen
    return (
      <g>
        <rect
          x={9}
          y={10}
          width={42}
          height={64}
          rx={5}
          fill="none"
          stroke="#e7dfc8"
          strokeWidth={1.1}
          opacity={0.7}
        />
      </g>
    );
  }

  const charMap: Record<number, { ch: string; color: string; size: number }> = {
    1: { ch: '東', color: COLOR_INK, size: 37 },
    2: { ch: '南', color: COLOR_INK, size: 37 },
    3: { ch: '西', color: COLOR_INK, size: 37 },
    4: { ch: '北', color: COLOR_INK, size: 37 },
    6: { ch: '發', color: COLOR_GREEN, size: 37 },
    7: { ch: '中', color: COLOR_RED, size: 39 },
  };
  const info = charMap[num];

  return (
    <text
      x={30}
      y={56}
      textAnchor="middle"
      fill={info.color}
      fontSize={info.size}
      fontWeight={900}
      fontFamily="'Noto Serif JP', 'SimSun', serif"
    >
      {info.ch}
    </text>
  );
}

export const MahjongTile: React.FC<MahjongTileProps> = ({
  tile,
  faceDown = false,
  rotated = false,
  size = 'md',
  highlight = 'none',
  className = '',
}) => {
  const uid = React.useId().replace(/:/g, '');
  const ivoryId = `tileIvory-${uid}`;
  const backId = `tileBack-${uid}`;
  const lipId = `tileLip-${uid}`;
  const label = faceDown ? '牌背' : tile ? tileToZhName(tile) : '';

  const tileSvg = (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 60 84"
      className="mj-tile-svg"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={ivoryId} x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0%" stopColor="#fffef9" />
          <stop offset="72%" stopColor="#f8f2e4" />
          <stop offset="100%" stopColor="#ece2cc" />
        </linearGradient>
        <linearGradient id={backId} x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stopColor="#e5a73b" />
          <stop offset="55%" stopColor="#cf8a1d" />
          <stop offset="100%" stopColor="#a7690f" />
        </linearGradient>
        <linearGradient id={lipId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d99626" />
          <stop offset="100%" stopColor="#b97714" />
        </linearGradient>
      </defs>

      {faceDown ? (
        <g>
          {/* Tile back body */}
          <rect x={1} y={1} width={58} height={82} rx={7} fill="#8a5409" />
          <rect x={2} y={2} width={56} height={78} rx={6} fill={`url(#${backId})`} />
          <rect
            x={6}
            y={6}
            width={48}
            height={70}
            rx={4}
            fill="none"
            stroke="#f7d383"
            strokeWidth={1.3}
            opacity={0.55}
          />
          <rect
            x={10}
            y={10}
            width={40}
            height={62}
            rx={3}
            fill="none"
            stroke="#94590a"
            strokeWidth={1}
            opacity={0.35}
          />
        </g>
      ) : (
        <g>
          {/* 3D Amber backing lip at top + base shadow rim */}
          <rect x={1} y={0.5} width={58} height={83} rx={7.5} fill="#c4b599" />
          <rect x={1.5} y={1} width={57} height={12} rx={6.5} fill={`url(#${lipId})`} />
          {/* Main ceramic ivory face */}
          <rect
            x={1.5}
            y={5}
            width={57}
            height={77.5}
            rx={6.5}
            fill={`url(#${ivoryId})`}
            stroke="#d7cbb4"
            strokeWidth={1}
          />
          {/* Subtle inner top sheen */}
          <path
            d="M7 7.5 H53"
            stroke="#ffffff"
            strokeWidth={1.6}
            strokeLinecap="round"
            opacity={0.9}
          />
          {/* Artwork centered slightly lower to account for 3D top lip */}
          <g transform="translate(0, 2.5)">
            {tile && <TileFaceSvg tile={tile} />}
          </g>
        </g>
      )}
    </svg>
  );

  const highlightClass =
    highlight === 'win'
      ? 'mj-tile-win'
      : highlight === 'dora'
        ? 'mj-tile-dora'
        : '';

  const sizeClass = `mj-size-${size}`;

  if (rotated) {
    return (
      <span
        className={`mj-tile-wrap mj-tile-rotated ${sizeClass} ${highlightClass} ${className}`}
        title={label}
      >
        <span className="mj-tile-rot-inner">{tileSvg}</span>
      </span>
    );
  }

  return (
    <span
      className={`mj-tile-wrap ${sizeClass} ${highlightClass} ${className}`}
      title={label}
    >
      {tileSvg}
    </span>
  );
};
