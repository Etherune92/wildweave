import {
  ELEMENTS,
  ElementType,
  FallMove,
  GravityResult,
  GridPos,
  MatchGroup,
  SpawnMove,
  SpecialGemType,
  SpecialSpawnSpec,
  SpecialTriggerEvent,
  SwapContext,
  SwapValidationResult,
  TileData,
} from '../types';

export interface MatchResolutionPlan {
  positionsToClear: GridPos[];
  specialSpawns: SpecialSpawnSpec[];
  specialTriggers: SpecialTriggerEvent[];
}

/**
 * Pure 7x7 match-3 board model with zero Phaser dependencies.
 *
 * Uses the 5 Elemental Symbols (fire, water, earth, spirit, light) and preserves
 * an optional `isTwisted?: boolean` field on tiles for future Twisted Elements chapters.
 *
 * Supports (aligned with latest GDD special match terminology):
 *  - Horizontal & vertical matches of 3+
 *  - 2x2 square matches (**Weave Moth** / Match-4)
 *  - Auto-firing Match-4 directional **Elemental Weave** (sweeps along the swap axis)
 *  - Auto-firing T/L or Match-5+ **Radial Pulse** & **Elemental Bloom** (3x3 outward pulse)
 *  - Explicit swap validation, gravity/refill, row clearing, and deadlock reshuffling
 */
export class MatchBoard {
  public readonly rows: number;
  public readonly cols: number;
  private grid: (TileData | null)[][];
  private nextTileId = 1;
  /** Elements excluded from natural initial spawns & gravity refills (e.g. Ch. 3 `icedObjectiveElement`). */
  private excludedElements = new Set<ElementType>();

  constructor(rows = 7, cols = 7) {
    this.rows = rows;
    this.cols = cols;
    this.grid = [];
    this.generateInitialBoard();
  }

  /**
   * Configures elements excluded from natural initial board generation and refills.
   * For Chapter 3 Frost-Lock stages, pass `[enc.icedObjectiveElement]` so it only appears under ice!
   */
  public setExcludedElements(elements: ElementType[]): void {
    this.excludedElements = new Set(elements);
  }

  private getSpawnPool(): readonly ElementType[] {
    if (this.excludedElements.size === 0) return ELEMENTS;
    const filtered = ELEMENTS.filter((el) => !this.excludedElements.has(el));
    return filtered.length > 0 ? filtered : ELEMENTS;
  }

  /**
   * Builds a clean board with no initial 3+ line OR 2x2 square matches
   * and guarantees at least one playable move.
   */
  public generateInitialBoard(): void {
    let attempts = 0;
    do {
      this.grid = Array.from({ length: this.rows }, () =>
        Array.from({ length: this.cols }, () => null)
      );

      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const forbidden = new Set<ElementType>();

          if (
            c >= 2 &&
            this.grid[r][c - 1] &&
            this.grid[r][c - 2] &&
            this.grid[r][c - 1]!.element === this.grid[r][c - 2]!.element
          ) {
            forbidden.add(this.grid[r][c - 1]!.element);
          }

          if (
            r >= 2 &&
            this.grid[r - 1][c] &&
            this.grid[r - 2][c] &&
            this.grid[r - 1][c]!.element === this.grid[r - 2][c]!.element
          ) {
            forbidden.add(this.grid[r - 1][c]!.element);
          }

          if (
            r >= 1 &&
            c >= 1 &&
            this.grid[r - 1][c - 1] &&
            this.grid[r - 1][c] &&
            this.grid[r][c - 1] &&
            this.grid[r - 1][c - 1]!.element === this.grid[r - 1][c]!.element &&
            this.grid[r - 1][c]!.element === this.grid[r][c - 1]!.element
          ) {
            forbidden.add(this.grid[r - 1][c - 1]!.element);
          }

          const pool = this.getSpawnPool();
          const candidates = pool.filter((el) => !forbidden.has(el));
          const fallbackPool = candidates.length > 0 ? candidates : pool;
          const chosen = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
          this.grid[r][c] = this.createTile(r, c, chosen);
        }
      }
      attempts++;
    } while (!this.hasValidMoves() && attempts < 60);
  }

  private createTile(
    row: number,
    col: number,
    element: ElementType,
    special?: SpecialGemType,
    isTwisted = false
  ): TileData {
    return {
      id: this.nextTileId++,
      row,
      col,
      element,
      special,
      ...(isTwisted ? { isTwisted: true } : {}),
    };
  }

  public isInBounds(pos: GridPos): boolean {
    return pos.row >= 0 && pos.row < this.rows && pos.col >= 0 && pos.col < this.cols;
  }

  public areAdjacent(a: GridPos, b: GridPos): boolean {
    return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
  }

  public getTile(row: number, col: number): TileData | null {
    if (!this.isInBounds({ row, col })) return null;
    return this.grid[row][col];
  }

  public getAllTiles(): TileData[] {
    const tiles: TileData[] = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const tile = this.grid[r][c];
        if (tile) tiles.push(tile);
      }
    }
    return tiles;
  }

  /**
   * Weaves thorny briar vines onto `count` random non-entangled tiles on the board.
   * Returns the newly entangled tiles.
   */
  public entangleRandomTiles(count: number, excludePositions: GridPos[] = []): TileData[] {
    const excluded = new Set(excludePositions.map((p) => `${p.row},${p.col}`));
    const candidates = this.getAllTiles().filter(
      (t) => !t.isBriarEntangled && !excluded.has(`${t.row},${t.col}`)
    );
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    const chosen = candidates.slice(0, Math.max(0, Math.min(count, candidates.length)));
    for (const tile of chosen) {
      tile.isBriarEntangled = true;
    }
    return chosen;
  }

  public countBriarEntangledTiles(): number {
    let count = 0;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c]?.isBriarEntangled) count++;
      }
    }
    return count;
  }

  public hasBriarEntangledTiles(): boolean {
    return this.countBriarEntangledTiles() > 0;
  }

  /**
   * Glazes `count` random non-blinded tiles in blinding sunlight (Chapter 2 mechanic).
   * If `preferCenter` is true, picks tiles closest to the center cluster of the board.
   */
  public blindRandomTiles(count: number, preferCenter = false, excludePositions: GridPos[] = []): TileData[] {
    const excluded = new Set(excludePositions.map((p) => `${p.row},${p.col}`));
    const candidates = this.getAllTiles().filter(
      (t) => !t.isBlinded && !excluded.has(`${t.row},${t.col}`)
    );

    if (preferCenter) {
      const cr = (this.rows - 1) / 2;
      const cc = (this.cols - 1) / 2;
      candidates.sort(
        (a, b) =>
          Math.hypot(a.row - cr, a.col - cc) +
          Math.random() * 1.1 -
          (Math.hypot(b.row - cr, b.col - cc) + Math.random() * 1.1)
      );
    } else {
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }
    }

    const chosen = candidates.slice(0, Math.max(0, Math.min(count, candidates.length)));
    for (const tile of chosen) {
      tile.isBlinded = true;
    }
    return chosen;
  }

  public countBlindedTiles(): number {
    let count = 0;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c]?.isBlinded) count++;
      }
    }
    return count;
  }

  public hasBlindedTiles(): boolean {
    return this.countBlindedTiles() > 0;
  }

  /**
   * Frees any orthogonally adjacent (up/down/left/right) Blinded tiles without consuming them.
   * Returns the newly freed tiles.
   */
  public clearAdjacentGlare(matchedPositions: GridPos[]): TileData[] {
    const seen = new Set<string>();
    const freed: TileData[] = [];
    const dirs = [
      { dr: -1, dc: 0 },
      { dr: 1, dc: 0 },
      { dr: 0, dc: -1 },
      { dr: 0, dc: 1 },
    ];
    for (const pos of matchedPositions) {
      for (const d of dirs) {
        const nr = pos.row + d.dr;
        const nc = pos.col + d.dc;
        const key = `${nr},${nc}`;
        if (seen.has(key) || !this.isInBounds({ row: nr, col: nc })) continue;
        const tile = this.grid[nr][nc];
        if (tile?.isBlinded) {
          seen.add(key);
          tile.isBlinded = false;
          freed.push(tile);
        }
      }
    }
    return freed;
  }

  // ---------------------------------------------------------------------------
  // CHAPTER 3: FROST-LOCKED (ICE) & LANTERN (DROP OBJECTIVE) TILES
  // ---------------------------------------------------------------------------

  /**
   * Freezes `count` eligible tiles into opaque Frost-Locked ice blocks.
   * When an exclusive `icedObjectiveElement` is passed (a single ElementType),
   * 100% of newly frozen tiles hide that exact element underneath so cracking ice
   * ALWAYS reveals the stage's iced objective element.
   */
  public frostRandomTiles(
    count: number,
    icedElementOrList: ElementType | ElementType[] = [],
    excludePositions: GridPos[] = [],
    allowedRows?: number[]
  ): TileData[] {
    const excluded = new Set(excludePositions.map((p) => `${p.row},${p.col}`));
    const rowFilter = allowedRows ? new Set(allowedRows) : null;
    const candidates = this.getAllTiles().filter(
      (t) =>
        !t.isFrostLocked &&
        !t.isLantern &&
        !t.isBriarEntangled &&
        !t.isBlinded &&
        !t.special &&
        !excluded.has(`${t.row},${t.col}`) &&
        (!rowFilter || rowFilter.has(t.row))
    );

    const guaranteedEl =
      typeof icedElementOrList === 'string' ? icedElementOrList : undefined;
    const weightedList = Array.isArray(icedElementOrList) ? icedElementOrList : [];

    const frozen: TileData[] = [];
    for (let i = 0; i < count && candidates.length > 0; i++) {
      const idx = Math.floor(Math.random() * candidates.length);
      const tile = candidates.splice(idx, 1)[0];
      if (guaranteedEl) {
        tile.element = guaranteedEl;
      } else if (weightedList.length > 0 && Math.random() < 0.72) {
        tile.element = weightedList[Math.floor(Math.random() * weightedList.length)];
      }
      tile.isFrostLocked = true;
      frozen.push(tile);
    }
    return frozen;
  }

  public countFrostLockedTiles(): number {
    let count = 0;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c]?.isFrostLocked) count++;
      }
    }
    return count;
  }

  public hasFrostLockedTiles(): boolean {
    return this.countFrostLockedTiles() > 0;
  }

  /**
   * Cracks any orthogonally adjacent (up/down/left/right) Frost-Locked tiles
   * without consuming the underlying tile element. Returns the newly thawed tiles.
   */
  public clearAdjacentFrost(positions: GridPos[]): TileData[] {
    const seen = new Set<string>();
    const thawed: TileData[] = [];
    const dirs = [
      { dr: -1, dc: 0 },
      { dr: 1, dc: 0 },
      { dr: 0, dc: -1 },
      { dr: 0, dc: 1 },
    ];
    for (const pos of positions) {
      for (const d of dirs) {
        const nr = pos.row + d.dr;
        const nc = pos.col + d.dc;
        const key = `${nr},${nc}`;
        if (seen.has(key) || !this.isInBounds({ row: nr, col: nc })) continue;
        const tile = this.grid[nr][nc];
        if (tile?.isFrostLocked) {
          seen.add(key);
          tile.isFrostLocked = false;
          thawed.push(tile);
        }
      }
    }
    return thawed;
  }

  /**
   * Spawns an unmatchable, unbreakable Lantern drop-objective tile in the top row.
   * Prefers an empty cell, otherwise replaces a regular non-locked, non-special tile in row 0.
   */
  public spawnLanternAtTop(preferredCol?: number): TileData | null {
    const cols: number[] = [];
    for (let c = 0; c < this.cols; c++) cols.push(c);
    if (preferredCol !== undefined && preferredCol >= 0 && preferredCol < this.cols) {
      const idx = cols.indexOf(preferredCol);
      if (idx > 0) {
        cols.splice(idx, 1);
        cols.unshift(preferredCol);
      }
    } else {
      for (let i = cols.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cols[i], cols[j]] = [cols[j], cols[i]];
      }
    }

    for (const c of cols) {
      const existing = this.grid[0][c];
      if (!existing) {
        const lantern = this.createTile(0, c, 'light');
        lantern.isLantern = true;
        this.grid[0][c] = lantern;
        return lantern;
      }
    }
    for (const c of cols) {
      const existing = this.grid[0][c];
      if (
        existing &&
        !existing.isLantern &&
        !existing.isFrostLocked &&
        !existing.isBlinded &&
        !existing.isBriarEntangled &&
        !existing.special
      ) {
        existing.isLantern = true;
        existing.element = 'light';
        return existing;
      }
    }
    return null;
  }

  public countLanternTiles(): number {
    let count = 0;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c]?.isLantern) count++;
      }
    }
    return count;
  }

  /**
   * Scans the bottom row (`this.rows - 1`) for any Lantern tiles, removes them
   * from the grid, and returns them so GameScene can animate collection & update objectives.
   */
  public collectBottomRowLanterns(): TileData[] {
    const bottomRow = this.rows - 1;
    const collected: TileData[] = [];
    for (let c = 0; c < this.cols; c++) {
      const tile = this.grid[bottomRow][c];
      if (tile?.isLantern) {
        collected.push(tile);
        this.grid[bottomRow][c] = null;
      }
    }
    return collected;
  }

  /**
   * Explicitly validates whether swapping two positions forms a valid match (3+ line or 2x2 square),
   * fires a special tile, or steers a Lantern tile sideways.
   * Does NOT mutate the board state.
   */
  public validateSwap(a: GridPos, b: GridPos): SwapValidationResult {
    if (!this.isInBounds(a) || !this.isInBounds(b)) {
      return { valid: false, reason: 'out-of-bounds', matches: [], directSpecialTriggers: [] };
    }
    if (!this.areAdjacent(a, b)) {
      return { valid: false, reason: 'not-adjacent', matches: [], directSpecialTriggers: [] };
    }

    const tileA = this.grid[a.row][a.col];
    const tileB = this.grid[b.row][b.col];
    if (!tileA || !tileB) {
      return { valid: false, reason: 'out-of-bounds', matches: [], directSpecialTriggers: [] };
    }
    // Frost-Locked (opaque ice) tiles cannot be dragged or swapped directly
    if (tileA.isFrostLocked || tileB.isFrostLocked) {
      return { valid: false, reason: 'frost-locked', matches: [], directSpecialTriggers: [] };
    }
    // Blinded / Sun-Glazed tiles cannot be dragged or swapped directly
    if (tileA.isBlinded || tileB.isBlinded) {
      return { valid: false, reason: 'blinded', matches: [], directSpecialTriggers: [] };
    }

    this.swapRaw(a, b);
    const matches = this.findMatches();
    const directSpecialTriggers: GridPos[] = [];
    if (this.grid[a.row][a.col]?.special) directSpecialTriggers.push({ row: a.row, col: a.col });
    if (this.grid[b.row][b.col]?.special) directSpecialTriggers.push({ row: b.row, col: b.col });
    this.swapRaw(a, b);

    // Lantern tiles CAN always be swapped with adjacent non-locked tiles to steer them around obstacles
    if (tileA.isLantern || tileB.isLantern) {
      return { valid: true, matches, directSpecialTriggers };
    }

    if (matches.length === 0 && directSpecialTriggers.length === 0) {
      return { valid: false, reason: 'no-match', matches: [], directSpecialTriggers: [] };
    }

    return { valid: true, matches, directSpecialTriggers };
  }

  public commitSwap(a: GridPos, b: GridPos): void {
    if (!this.isInBounds(a) || !this.isInBounds(b)) return;
    this.swapRaw(a, b);
  }

  private swapRaw(a: GridPos, b: GridPos): void {
    const temp = this.grid[a.row][a.col];
    this.grid[a.row][a.col] = this.grid[b.row][b.col];
    this.grid[b.row][b.col] = temp;

    if (this.grid[a.row][a.col]) {
      this.grid[a.row][a.col]!.row = a.row;
      this.grid[a.row][a.col]!.col = a.col;
    }
    if (this.grid[b.row][b.col]) {
      this.grid[b.row][b.col]!.row = b.row;
      this.grid[b.row][b.col]!.col = b.col;
    }
  }

  /**
   * Detects horizontal 3+ runs, vertical 3+ runs, and 2x2 square matches.
   */
  public findMatches(): MatchGroup[] {
    const matchedMask: boolean[][] = Array.from({ length: this.rows }, () =>
      Array.from({ length: this.cols }, () => false)
    );

    const canMatch = (t: TileData | null): t is TileData =>
      t !== null && !t.isFrostLocked && !t.isLantern;

    // 1. Horizontal runs (3+) — Blinded tiles can participate in matches to break their blind; Frost-Locked & Lanterns cannot
    for (let r = 0; r < this.rows; r++) {
      let c = 0;
      while (c < this.cols) {
        const startTile = this.grid[r][c];
        if (!canMatch(startTile)) {
          c++;
          continue;
        }
        let runEnd = c + 1;
        while (
          runEnd < this.cols &&
          canMatch(this.grid[r][runEnd]) &&
          this.grid[r][runEnd]!.element === startTile.element
        ) {
          runEnd++;
        }
        if (runEnd - c >= 3) {
          for (let k = c; k < runEnd; k++) matchedMask[r][k] = true;
        }
        c = runEnd;
      }
    }

    // 2. Vertical runs (3+)
    for (let c = 0; c < this.cols; c++) {
      let r = 0;
      while (r < this.rows) {
        const startTile = this.grid[r][c];
        if (!canMatch(startTile)) {
          r++;
          continue;
        }
        let runEnd = r + 1;
        while (
          runEnd < this.rows &&
          canMatch(this.grid[runEnd][c]) &&
          this.grid[runEnd][c]!.element === startTile.element
        ) {
          runEnd++;
        }
        if (runEnd - r >= 3) {
          for (let k = r; k < runEnd; k++) matchedMask[k][c] = true;
        }
        r = runEnd;
      }
    }

    // 3. 2x2 Square matches (Match-4)
    for (let r = 0; r < this.rows - 1; r++) {
      for (let c = 0; c < this.cols - 1; c++) {
        const tl = this.grid[r][c];
        const tr = this.grid[r][c + 1];
        const bl = this.grid[r + 1][c];
        const br = this.grid[r + 1][c + 1];
        if (
          canMatch(tl) &&
          canMatch(tr) &&
          canMatch(bl) &&
          canMatch(br) &&
          tl.element === tr.element &&
          tl.element === bl.element &&
          tl.element === br.element
        ) {
          matchedMask[r][c] = true;
          matchedMask[r][c + 1] = true;
          matchedMask[r + 1][c] = true;
          matchedMask[r + 1][c + 1] = true;
        }
      }
    }

    // Merge connected matched tiles of the same element into MatchGroups
    const visited: boolean[][] = Array.from({ length: this.rows }, () =>
      Array.from({ length: this.cols }, () => false)
    );
    const groups: MatchGroup[] = [];
    const dirs: GridPos[] = [
      { row: -1, col: 0 },
      { row: 1, col: 0 },
      { row: 0, col: -1 },
      { row: 0, col: 1 },
    ];

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!matchedMask[r][c] || visited[r][c]) continue;
        const originTile = this.grid[r][c];
        if (!originTile) continue;

        const element = originTile.element;
        const queue: GridPos[] = [{ row: r, col: c }];
        const positions: GridPos[] = [];
        visited[r][c] = true;

        while (queue.length > 0) {
          const curr = queue.shift()!;
          positions.push(curr);

          for (const d of dirs) {
            const nr = curr.row + d.row;
            const nc = curr.col + d.col;
            if (
              nr >= 0 &&
              nr < this.rows &&
              nc >= 0 &&
              nc < this.cols &&
              matchedMask[nr][nc] &&
              !visited[nr][nc] &&
              this.grid[nr][nc]?.element === element
            ) {
              visited[nr][nc] = true;
              queue.push({ row: nr, col: nc });
            }
          }
        }

        groups.push({ element, positions });
      }
    }

    return groups;
  }

  /**
   * Auto-fires Match-4 (line or 2x2 square) directional Magic Missiles and
   * Match-5+ Magic Warp Bombs right when the match happens.
   */
  public planMatchResolution(
    groups: MatchGroup[],
    swapContext?: SwapContext | null,
    directSpecialTriggers: GridPos[] = []
  ): MatchResolutionPlan {
    const clearSet = new Set<string>();
    const specialSpawns: SpecialSpawnSpec[] = [];
    const specialTriggers: SpecialTriggerEvent[] = [];

    for (const group of groups) {
      for (const pos of group.positions) {
        clearSet.add(`${pos.row},${pos.col}`);
      }

      if (group.positions.length >= 4) {
        const anchor = this.pickSpecialAnchor(group, swapContext);
        const rows = new Set(group.positions.map((p) => p.row)).size;
        const cols = new Set(group.positions.map((p) => p.col)).size;
        let special: SpecialGemType;

        if (group.positions.length === 4 && rows === 2 && cols === 2) {
          // 2x2 square Match-4 -> Weave Moth
          special = 'weave-moth';
        } else if (group.positions.length >= 5 && rows >= 2 && cols >= 2) {
          // T-shape / L-shape (5+ non-line, non-square) -> Radial Pulse
          special = 'radial-pulse';
        } else if (group.positions.length >= 5) {
          // Straight 5+ line -> Elemental Bloom
          special = 'elemental-bloom';
        } else if (swapContext) {
          special = swapContext.axis === 'horizontal' ? 'missile-h' : 'missile-v';
        } else if (cols > rows) {
          special = 'missile-h';
        } else if (rows > cols) {
          special = 'missile-v';
        } else {
          special = (anchor.row + anchor.col) % 2 === 0 ? 'missile-h' : 'missile-v';
        }

        const affected = this.getSpecialAffectedPositions(
          anchor.row,
          anchor.col,
          special,
          group.element
        );
        specialTriggers.push({
          row: anchor.row,
          col: anchor.col,
          element: group.element,
          special,
          affectedPositions: affected,
        });

        for (const target of affected) {
          clearSet.add(`${target.row},${target.col}`);
        }
      }
    }

    for (const pos of directSpecialTriggers) {
      clearSet.add(`${pos.row},${pos.col}`);
    }

    const detonatedKeys = new Set<string>();
    const queue: GridPos[] = [];

    for (const key of clearSet) {
      const [r, c] = key.split(',').map(Number);
      const tile = this.grid[r]?.[c];
      if (tile?.special && !detonatedKeys.has(key)) {
        detonatedKeys.add(key);
        queue.push({ row: r, col: c });
      }
    }

    while (queue.length > 0) {
      const pos = queue.shift()!;
      const tile = this.grid[pos.row]?.[pos.col];
      if (!tile || !tile.special) continue;

      const affected = this.getSpecialAffectedPositions(
        pos.row,
        pos.col,
        tile.special,
        tile.element
      );
      specialTriggers.push({
        row: pos.row,
        col: pos.col,
        element: tile.element,
        special: tile.special,
        affectedPositions: affected,
      });

      for (const target of affected) {
        const tKey = `${target.row},${target.col}`;
        clearSet.add(tKey);
        const targetTile = this.grid[target.row]?.[target.col];
        if (targetTile?.special && !detonatedKeys.has(tKey)) {
          detonatedKeys.add(tKey);
          queue.push(target);
        }
      }
    }

    const positionsToClear: GridPos[] = Array.from(clearSet).map((key) => {
      const [row, col] = key.split(',').map(Number);
      return { row, col };
    });

    return { positionsToClear, specialSpawns, specialTriggers };
  }

  private pickSpecialAnchor(group: MatchGroup, swapContext?: SwapContext | null): GridPos {
    if (swapContext) {
      const atTo = group.positions.find(
        (p) => p.row === swapContext.to.row && p.col === swapContext.to.col
      );
      if (atTo) return atTo;

      const atFrom = group.positions.find(
        (p) => p.row === swapContext.from.row && p.col === swapContext.from.col
      );
      if (atFrom) return atFrom;
    }

    const avgR = group.positions.reduce((acc, p) => acc + p.row, 0) / group.positions.length;
    const avgC = group.positions.reduce((acc, p) => acc + p.col, 0) / group.positions.length;
    let best = group.positions[0];
    let bestDist = Infinity;
    for (const p of group.positions) {
      const d = Math.hypot(p.row - avgR, p.col - avgC);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  public getSpecialAffectedPositions(
    row: number,
    col: number,
    special: SpecialGemType,
    element?: ElementType
  ): GridPos[] {
    const out: GridPos[] = [];
    if (special === 'weave-moth') {
      // Weave Moth only clears its own 2x2 square group + 1 bonus target tile chosen by GameScene
      return out;
    }
    if (special === 'elemental-bloom' && element) {
      // Absorb all tiles of the matched element across the board
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.grid[r][c]?.element === element) {
            out.push({ row: r, col: c });
          }
        }
      }
      return out;
    }
    if (special === 'missile-h') {
      for (let c = 0; c < this.cols; c++) out.push({ row, col: c });
    } else if (special === 'missile-v') {
      for (let r = 0; r < this.rows; r++) out.push({ row: r, col });
    } else {
      // radial-pulse & warp-bomb fallback: 3x3 area around anchor
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const pos = { row: row + dr, col: col + dc };
          if (this.isInBounds(pos)) out.push(pos);
        }
      }
    }
    return out;
  }

  public spawnSpecialTile(spec: SpecialSpawnSpec): TileData {
    const tile = this.createTile(spec.row, spec.col, spec.element, spec.special);
    this.grid[spec.row][spec.col] = tile;
    return tile;
  }

  /**
   * Clears matched tiles from the grid.
   * When `stripGlareOnly` is true (special attacks / spells), any Blinded tile in `positions`
   * ONLY has its glare removed (`isBlinded = false`) and remains on the board uncollected.
   */
  public clearPositions(
    positions: GridPos[],
    opts?: { stripGlareOnly?: boolean }
  ): TileData[] {
    const removed: TileData[] = [];
    const seen = new Set<string>();
    const stripOnly = Boolean(opts?.stripGlareOnly);

    for (const pos of positions) {
      if (!this.isInBounds(pos)) continue;
      const key = `${pos.row},${pos.col}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const tile = this.grid[pos.row][pos.col];
      if (!tile) continue;
      // Lantern tiles are unbreakable by matches, specials, or spells
      if (tile.isLantern) continue;
      // Frost-Locked tiles cannot be destroyed directly; they must be cracked by adjacent clears
      if (tile.isFrostLocked) continue;
      if (stripOnly && tile.isBlinded) {
        tile.isBlinded = false;
        continue;
      }
      removed.push(tile);
      this.grid[pos.row][pos.col] = null;
    }

    return removed;
  }

  /**
   * Strips glare from any Blinded tiles at the given positions WITHOUT clearing them.
   * Returns the newly freed tiles so GameScene can animate & count glareCleared.
   */
  public stripGlareAtPositions(positions: GridPos[]): TileData[] {
    const freed: TileData[] = [];
    const seen = new Set<string>();
    for (const pos of positions) {
      if (!this.isInBounds(pos)) continue;
      const key = `${pos.row},${pos.col}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const tile = this.grid[pos.row][pos.col];
      if (tile?.isBlinded) {
        tile.isBlinded = false;
        freed.push(tile);
      }
    }
    return freed;
  }

  public clearRow(row: number, opts?: { stripGlareOnly?: boolean }): TileData[] {
    if (row < 0 || row >= this.rows) return [];
    const positions: GridPos[] = [];
    for (let c = 0; c < this.cols; c++) positions.push({ row, col: c });
    return this.clearPositions(positions, opts);
  }

  public pickRandomRow(): number {
    return Math.floor(Math.random() * this.rows);
  }

  public applyGravityAndRefill(): GravityResult {
    const moved: FallMove[] = [];
    const spawned: SpawnMove[] = [];

    for (let c = 0; c < this.cols; c++) {
      let writeRow = this.rows - 1;

      for (let r = this.rows - 1; r >= 0; r--) {
        const tile = this.grid[r][c];
        if (!tile) continue;

        // Opaque Frost-Locked ice blocks stay stationary and block tiles (including Lanterns) above them
        if (tile.isFrostLocked) {
          writeRow = r - 1;
          continue;
        }

        if (r !== writeRow) {
          this.grid[writeRow][c] = tile;
          this.grid[r][c] = null;
          tile.row = writeRow;
          tile.col = c;
          moved.push({ tile, fromRow: r, toRow: writeRow, col: c });
        }
        writeRow--;
      }

      // Refill empty cells above the highest stationary obstacle (or entire column when no frost blocks exist)
      const emptyRows: number[] = [];
      for (let r = writeRow; r >= 0; r--) {
        if (!this.grid[r][c]) emptyRows.push(r);
      }
      const missingCount = emptyRows.length;
      const pool = this.getSpawnPool();
      emptyRows.forEach((r, idx) => {
        const randomElement = pool[Math.floor(Math.random() * pool.length)];
        const newTile = this.createTile(r, c, randomElement);
        this.grid[r][c] = newTile;
        spawned.push({ tile: newTile, row: r, col: c, spawnIndex: Math.min(idx, missingCount) });
      });
    }

    return { moved, spawned };
  }

  public findHintMove(): [GridPos, GridPos] | null {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const curr: GridPos = { row: r, col: c };
        if (c + 1 < this.cols) {
          const right: GridPos = { row: r, col: c + 1 };
          if (this.validateSwap(curr, right).valid) return [curr, right];
        }
        if (r + 1 < this.rows) {
          const down: GridPos = { row: r + 1, col: c };
          if (this.validateSwap(curr, down).valid) return [curr, down];
        }
      }
    }
    return null;
  }

  public hasValidMoves(): boolean {
    return this.findHintMove() !== null;
  }

  public reshuffle(): TileData[] {
    const tiles = this.getAllTiles();
    let attempts = 0;

    while (attempts < 40) {
      const elements = tiles.map((t) => t.element);
      for (let i = elements.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [elements[i], elements[j]] = [elements[j], elements[i]];
      }

      let idx = 0;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const tile = this.grid[r][c];
          if (tile) {
            tile.element = elements[idx++];
            tile.row = r;
            tile.col = c;
          }
        }
      }

      if (this.findMatches().length === 0 && this.hasValidMoves()) {
        return this.getAllTiles();
      }
      attempts++;
    }

    this.generateInitialBoard();
    return this.getAllTiles();
  }
}
