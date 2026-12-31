// Development DevTools helper. Uses real songs with renderer-only Artist/Genre membership.
// No database or audio files are written. Reloading the app also clears the fixture.
let session;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function leaveDetail(router) {
  await router.navigate({ to: '/main-player/home' });
  // navigate() can finish before React commits the new route.
  for (let attempt = 0; attempt < 250; attempt++) {
    if (!document.querySelector('[data-artist-id],.genre-info-page-container')) return;
    await wait(20);
  }
  throw new Error('Home has not finished rendering. Try again when loading completes.');
}

export async function start(count = 100) {
  if (!Number.isInteger(count) || count < 1) throw new Error('Use a positive whole song count.');
  if (session) await stop();
  const router = window.__TSR_ROUTER__;
  if (!router) throw new Error('Open this helper in the running NoraX development renderer.');
  const client = router.options.context.queryClient;
  const [songs, artists, genres] = await Promise.all([
    window.api.audioLibraryControls.getAllSongs('aToZ', 'notSelected', { start: 0, end: count }),
    window.api.artistsData.getArtistData([], 'aToZ', 'notSelected'),
    window.api.genresData.getGenresData([], 'aToZ')
  ]);
  if (!songs.data.length || !artists.data.length || !genres.data.length)
    throw new Error('The library needs songs, at least one artist, and at least one genre.');
  await leaveDetail(router);
  const membership = songs.data.map((song) => ({ songId: song.songId }));
  const artist = { ...artists.data[0], songs: membership };
  const genre = { ...genres.data[0], songs: membership };
  const fixtures = [
    { key: ['artists', 'single', artist.artistId], data: { ...artists, data: [artist] } },
    { key: ['genres', 'single', genre.genreId], data: { ...genres, data: [genre] } }
  ];
  session = { router, client, artist, genre, fixtures };
  for (const fixture of fixtures) {
    fixture.defaults = client.getQueryDefaults(fixture.key);
    // Retain just the simulated metadata across Back. Song queries use normal app settings.
    client.setQueryDefaults(fixture.key, {
      ...fixture.defaults,
      gcTime: Infinity,
      staleTime: Infinity
    });
    client.setQueryData(fixture.key, fixture.data);
  }
  console.info(
    `Detail UAT: ${membership.length} real songs. Artist: ${artist.name}; Genre: ${genre.name}. ` +
      'In Artist, click Show all in the songs section. Use open("genre") to switch and stop() to clean up.'
  );
  await open('artist');
  return { songs: membership.length, artist: artist.name, genre: genre.name };
}

export async function open(kind) {
  if (!session) throw new Error('Run start() first.');
  if (kind !== 'artist' && kind !== 'genre') throw new Error('Choose "artist" or "genre".');
  await leaveDetail(session.router);
  return session.router.navigate({
    to:
      kind === 'artist'
        ? `/main-player/artists/${session.artist.artistId}`
        : `/main-player/genres/${session.genre.genreId}`
  });
}

export async function stop() {
  if (!session) return;
  await leaveDetail(session.router);
  for (const fixture of session.fixtures) {
    session.client.setQueryDefaults(fixture.key, fixture.defaults);
    session.client.removeQueries({ queryKey: fixture.key, exact: true });
  }
  session = undefined;
  console.info('Detail UAT removed. Artist/Genre metadata will load from the library again.');
}
