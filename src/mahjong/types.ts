export type Suit = 'm' | 'p' | 's' | 'z';

export type Wind = 'east' | 'south' | 'west' | 'north';

export type MeldType = 'chi' | 'pon' | 'daiminkan' | 'kakan' | 'ankan';

export type WinType = 'ron' | 'tsumo';

export interface TileInstance {
  /** 0..8: 1m-9m, 9..17: 1p-9p, 18..26: 1s-9s, 27..30: ESWN, 31..33: WGR */
  id: number;
  /** True only for red fives (赤5m / 赤5p / 赤5s) */
  isRed?: boolean;
}

export interface Meld {
  type: MeldType;
  tiles: TileInstance[];
  /** Index of the tile called from another player (0, 1, or 2; unused for ankan) */
  calledIndex?: number;
  /** Which seat the tile was called from */
  fromPlayer?: 'kamicha' | 'toimen' | 'shimocha' | 'self';
}

export interface HandContext {
  /** Concealed tiles in hand BEFORE adding winTile (total 13 - 3 * melds.length) */
  closedTiles: TileInstance[];
  /** Open melds and concealed kans */
  melds: Meld[];
  /** The 14th winning tile */
  winTile: TileInstance;
  winType: WinType;
  roundWind: Wind;
  seatWind: Wind;
  /** Dora indicator tiles (1 to 5) */
  doraIndicators: TileInstance[];
  /** Ura dora indicator tiles (active only when Riichi / Double Riichi) */
  uraDoraIndicators: TileInstance[];
  /** Number of honba counters (本场数) */
  honba: number;

  // Situational flags
  isRiichi: boolean;
  isDoubleRiichi: boolean;
  isIppatsu: boolean;
  isHaitei: boolean;
  isHoutei: boolean;
  isRinshan: boolean;
  isChankan: boolean;
  isTenhou: boolean;
  isChiihou: boolean;
  /** Local yaku situational flags */
  isRenhou?: boolean;
  isTsubameGaeshi?: boolean;
  isKanburi?: boolean;

  /** Whether to include local yaku (古役) in scoring */
  includeLocalYaku: boolean;
}

export type WaitType = 'ryanmen' | 'shanpon' | 'kanchan' | 'penchan' | 'tanki' | 'kokushi' | 'kokushi13' | 'chiitoi';

export interface ParsedGroup {
  kind: 'shuntsu' | 'koutsu' | 'kantsu' | 'toitsu';
  /** Base tile id (lowest tile for shuntsu, tile id for others) */
  tileId: number;
  /** Whether this group is open (chi/pon/daiminkan/kakan, or ron-completed koutsu) */
  isOpen: boolean;
  /** Whether this group came from a declared meld */
  fromMeld: boolean;
  /** Original meld type if fromMeld */
  meldType?: MeldType;
  /** True if winTile completed this specific group */
  containsWinTile: boolean;
}

export interface HandDecomposition {
  shape: 'standard' | 'chiitoitsu' | 'kokushi';
  groups: ParsedGroup[]; // For standard: 4 melds + 1 pair. For chiitoi: 7 pairs. For kokushi: []
  pairTileId?: number;
  waitType: WaitType;
}

export interface FuItem {
  label: string;
  detail: string;
  fu: number;
}

export interface FuResult {
  rawFu: number;
  roundedFu: number;
  items: FuItem[];
  isFixed: boolean;
  fixedReason?: string;
}

export interface YakuMatch {
  id: string;
  name: string;
  jpName: string;
  han: number;
  /** For Yakuman: 1 = 役满, 2 = 双倍役满 */
  yakumanMultiplier?: number;
  isLocal?: boolean;
  note?: string;
}

export interface DoraBreakdown {
  doraCount: number;
  uraDoraCount: number;
  akaDoraCount: number;
  totalDora: number;
  doraTiles: number[];
  uraDoraTiles: number[];
}

export type ScoreRank =
  | 'normal'
  | 'mangan'
  | 'haneman'
  | 'baiman'
  | 'sanbaiman'
  | 'kazoe_yakuman'
  | 'yakuman'
  | 'double_yakuman'
  | 'triple_yakuman'
  | 'quadruple_yakuman'
  | 'multi_yakuman';

export interface PaymentBreakdown {
  isDealer: boolean;
  winType: WinType;
  basePoints: number;
  honba: number;
  /** Ron payment without honba */
  ronBase?: number;
  /** Ron payment including honba (+300 * honba) */
  ronTotal?: number;
  /** Dealer tsumo: each non-dealer pays without honba */
  tsumoAllBase?: number;
  /** Dealer tsumo: each non-dealer pays including honba (+100 * honba) */
  tsumoAllTotal?: number;
  /** Non-dealer tsumo: each non-dealer pays without honba */
  tsumoKoBase?: number;
  /** Non-dealer tsumo: each non-dealer pays including honba (+100 * honba) */
  tsumoKoTotal?: number;
  /** Non-dealer tsumo: dealer pays without honba */
  tsumoOyaBase?: number;
  /** Non-dealer tsumo: dealer pays including honba (+100 * honba) */
  tsumoOyaTotal?: number;
  /** Total points received by winner (including honba) */
  totalWon: number;
  /** Human-readable step-by-step calculation lines */
  steps: string[];
}

export interface ScoreResult {
  valid: boolean;
  error?: string;
  decomposition: HandDecomposition;
  fu: FuResult;
  yaku: YakuMatch[];
  dora: DoraBreakdown;
  yakuHan: number;
  totalHan: number;
  isYakuman: boolean;
  yakumanMultiplier: number;
  rank: ScoreRank;
  rankLabel: string;
  payment: PaymentBreakdown;
  /** True when Han >= 5 (Mangan or higher) so Fu does not change the score */
  fuIrrelevant: boolean;
}
