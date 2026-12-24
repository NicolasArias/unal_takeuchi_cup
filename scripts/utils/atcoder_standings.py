from __future__ import annotations

from typing import Any

import requests
from bs4 import BeautifulSoup

from .atcoder_constants import ATCODER_BASE_URL
from .atcoder_models import AcceptedSubmission
from .atcoder_parsing import has_next_page, parse_submission_row
from .atcoder_http import AtCoderHttpMixin


class AtCoderStandingsMixin(AtCoderHttpMixin):
    def fetch_contest_results(self, contest_id: str) -> list[dict[str, Any]]:
        url = f"{ATCODER_BASE_URL}/contests/{contest_id}/results/json"
        try:
            results = self._get_json(
                self.atcoder_session,
                url,
                self.atcoder_limiter,
            )
        except requests.HTTPError as error:
            if error.response is not None and error.response.status_code == 404:
                return []
            raise

        if not isinstance(results, list) or not all(
            isinstance(item, dict) for item in results
        ):
            raise ValueError(f"Unexpected official results for {contest_id}")
        return results

    def fetch_provisional_standings(
        self, contest_id: str
    ) -> list[dict[str, Any]]:
        if not self.cookie:
            raise RuntimeError(
                "ATCODER_COOKIE is required to fetch provisional standings."
            )

        url = f"{ATCODER_BASE_URL}/contests/{contest_id}/standings/json"
        data = self._get_json(self.atcoder_session, url, self.atcoder_limiter)
        if not isinstance(data, dict) or not isinstance(
            data.get("StandingsData"), list
        ):
            raise ValueError(f"Unexpected provisional standings for {contest_id}")
        if not all(isinstance(item, dict) for item in data["StandingsData"]):
            raise ValueError(f"Invalid standings rows for {contest_id}")
        return data["StandingsData"]

    def fetch_accepted_submissions(
        self, username: str, contest_id: str
    ) -> list[AcceptedSubmission]:
        cache_key = (username.casefold(), contest_id.casefold())
        if cache_key in self.submission_cache:
            return self.submission_cache[cache_key]

        url = f"{ATCODER_BASE_URL}/contests/{contest_id}/submissions"
        submissions: list[AcceptedSubmission] = []
        page = 1

        while True:
            params: dict[str, str | int] = {
                "f.User": username,
                "f.Status": "AC",
                "orderBy": "created",
                "desc": "true",
            }
            if page > 1:
                params["page"] = page

            response = self._request_get(
                self.atcoder_session,
                url,
                params=params,
                limiter=self.atcoder_limiter,
            )
            if "/login" in response.url:
                raise RuntimeError(
                    f"AtCoder redirected to login while fetching {username}'s "
                    "submissions; verify ATCODER_COOKIE."
                )

            soup = BeautifulSoup(response.text, "html.parser")
            bodies = soup.find_all("tbody")
            if not bodies:
                break

            rows = bodies[0].find_all("tr")
            if not rows:
                break

            for row in rows:
                submission = parse_submission_row(row)
                if (
                    submission
                    and submission.username.casefold() == username.casefold()
                ):
                    submissions.append(submission)

            if not has_next_page(soup, page, len(rows)):
                break
            page += 1

        self.submission_cache[cache_key] = submissions
        return submissions
