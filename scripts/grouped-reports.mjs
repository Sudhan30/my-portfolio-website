// On a busy machine several reports of what is on screen arrive together, oldest
// first. This init script makes every delivery such a group, each report behind a
// stale one that says the opposite, so that no check has to wait for the chance.
export const groupedReports = () => {
  window.__reports = 0;
  const Real = window.IntersectionObserver;
  window.IntersectionObserver = class extends Real {
    constructor(run, options) {
      super((entries, observer) => {
        window.__reports += 1;
        run(entries.flatMap((entry) => [{
          target: entry.target,
          time: entry.time,
          isIntersecting: !entry.isIntersecting,
          intersectionRatio: entry.isIntersecting ? 0 : 1,
        }, entry]), observer);
      }, options);
    }
  };
};
