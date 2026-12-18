export function sensitivity(robust) {
  const rows = [100, 200, 400].map((bins) => {
    const c = bins === 200 ? robust.full : robust.phase_bins[bins];
    return [bins, c.period, c.depth, c.duration];
  });
  return { rows, range: robust.leave_one_event_depth };
}
