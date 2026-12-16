export function groupReviews(reviews) {
  return {
    text: reviews.filter((review) => review.text?.trim()),
    audio: reviews.filter((review) => review.audio),
  };
}

export function selectReviewTab(root, format) {
  for (const tab of root.querySelectorAll('[role="tab"]')) {
    const selected = tab.dataset.reviewTab === format;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  for (const panel of root.querySelectorAll('[role="tabpanel"]')) {
    panel.hidden = panel.dataset.reviewPanel !== format;
    if (panel.hidden) {
      for (const audio of panel.querySelectorAll("audio")) {
        if (!audio.paused) audio.pause();
      }
    }
  }
  root.dispatchEvent(new Event("review-tab-change"));
}

export function showAvailableReviewTab(root, groups) {
  const selected = root.querySelector('[aria-selected="true"]').dataset.reviewTab;
  const format = groups[selected].length ? selected : groups.text.length ? "text" : "audio";
  selectReviewTab(root, format);
}
