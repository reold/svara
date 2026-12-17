const enum Sources {
  jiosaavn,
}

const enum LibraryItem {
  track,
  playlist,
}

export const capabilities = {
  sources: {
    [Sources.jiosaavn]: {
      integrations: {
        search: {
          song: true,
          playlist: true,
        },
        suggestion: {
          song: true,
        },
      },
    },
  },
};

export const library = {
  sourceName: Sources.jiosaavn,

  search: (query: string, options: { kind: LibraryItem }) => {},
};
