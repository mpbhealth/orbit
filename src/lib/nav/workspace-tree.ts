export type NavBoard = {
  id: string;
  name: string;
  folder_id: string | null;
  color: string | null;
  icon: string | null;
  isFavorite?: boolean;
  position?: number;
};

export type NavFolder = {
  id: string;
  name: string;
};

export type NavFolderGroup = {
  folder: NavFolder;
  boards: NavBoard[];
};

export function sortNavBoards(boards: NavBoard[]): NavBoard[] {
  return boards
    .map((board, index) => ({ board, index }))
    .sort((a, b) => {
      const aPos = a.board.position;
      const bPos = b.board.position;
      if (aPos != null || bPos != null) {
        const byPosition = (aPos ?? Number.MAX_SAFE_INTEGER) - (bPos ?? Number.MAX_SAFE_INTEGER);
        if (byPosition !== 0) return byPosition;
      }
      return a.index - b.index;
    })
    .map(({ board }) => board);
}

export function sameNavFolder(folderId: string | null | undefined, other: string | null | undefined): boolean {
  return (folderId ?? null) === (other ?? null);
}

export function mergeOrderedIds(existingIds: string[], orderedIds: string[]): string[] {
  const existing = new Set(existingIds);
  const seen = new Set<string>();
  const next: string[] = [];

  for (const id of orderedIds) {
    if (!existing.has(id) || seen.has(id)) continue;
    next.push(id);
    seen.add(id);
  }

  for (const id of existingIds) {
    if (seen.has(id)) continue;
    next.push(id);
  }

  return next;
}

export function applySiblingBoardOrder(
  boards: NavBoard[],
  orderedIds: string[],
  folderId: string | null
): NavBoard[] {
  const siblings = sortNavBoards(boards.filter((board) => sameNavFolder(board.folder_id, folderId)));
  const nextIds = mergeOrderedIds(
    siblings.map((board) => board.id),
    orderedIds
  );
  const remapped = new Map<string, NavBoard>();
  nextIds.forEach((id, index) => {
    const board = siblings.find((item) => item.id === id);
    if (board) remapped.set(id, { ...board, position: index });
  });

  return boards.map((board) => remapped.get(board.id) ?? board);
}

export function moveIdInOrder(orderedIds: string[], id: string, delta: -1 | 1): string[] | null {
  const index = orderedIds.indexOf(id);
  const nextIndex = index + delta;
  if (index < 0 || nextIndex < 0 || nextIndex >= orderedIds.length) return null;
  const next = [...orderedIds];
  const [moved] = next.splice(index, 1);
  next.splice(nextIndex, 0, moved);
  return next;
}

export function favoriteBoards(boards: NavBoard[]): NavBoard[] {
  return sortNavBoards(boards.filter((board) => board.isFavorite));
}

export function groupBoardsForNav(
  folders: NavFolder[],
  boards: NavBoard[]
): { folders: NavFolderGroup[]; unfiled: NavBoard[] } {
  return {
    folders: folders.map((folder) => ({
      folder,
      boards: sortNavBoards(boards.filter((board) => board.folder_id === folder.id)),
    })),
    unfiled: sortNavBoards(boards.filter((board) => !board.folder_id)),
  };
}

export function isImportedSubitemBoard(name: string): boolean {
  return /^subitems of\s+/i.test(name.trim());
}

export function boardsForSidebar(boards: NavBoard[], query: string): NavBoard[] {
  if (query.trim()) return boards;
  return boards.filter((board) => !isImportedSubitemBoard(board.name));
}

export function filterNavTree(
  folders: NavFolder[],
  boards: NavBoard[],
  query: string
): { folders: NavFolderGroup[]; unfiled: NavBoard[] } {
  const scoped = boardsForSidebar(boards, query);
  const needle = query.trim().toLowerCase();
  if (!needle) return groupBoardsForNav(folders, scoped);

  const folderIdsByName = new Set(
    folders.filter((folder) => folder.name.toLowerCase().includes(needle)).map((folder) => folder.id)
  );

  const visibleBoards = scoped.filter(
    (board) =>
      board.name.toLowerCase().includes(needle) ||
      (board.folder_id != null && folderIdsByName.has(board.folder_id))
  );

  const visibleFolders = folders.filter(
    (folder) =>
      folderIdsByName.has(folder.id) || visibleBoards.some((board) => board.folder_id === folder.id)
  );

  return groupBoardsForNav(visibleFolders, visibleBoards);
}
