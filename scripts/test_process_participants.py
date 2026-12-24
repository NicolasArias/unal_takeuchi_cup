import csv
import tempfile
import unittest
from pathlib import Path

from process_participants import read_videos


class ProcessParticipantVideosTests(unittest.TestCase):
    def test_video_import_preserves_approval_without_copying_form_email(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            csv_path = Path(temp_dir) / "videos.csv"
            with csv_path.open("w", encoding="utf-8", newline="") as file:
                writer = csv.DictWriter(
                    file,
                    fieldnames=[
                        "Marca temporal",
                        "Dirección de correo electrónico",
                        "Usuario atcoder",
                        "Ronda",
                        "Problema",
                        "Link del video",
                    ],
                )
                writer.writeheader()
                writer.writerow(
                    {
                        "Marca temporal": "23/12/2026 21:18:04",
                        "Dirección de correo electrónico": "private@example.com",
                        "Usuario atcoder": "Alice",
                        "Ronda": "Ronda 1",
                        "Problema": "D",
                        "Link del video": "https://youtu.be/abcdefghijk",
                    }
                )
                writer.writerow(
                    {
                        "Marca temporal": "24/12/2026 21:18:04",
                        "Dirección de correo electrónico": "private@example.com",
                        "Usuario atcoder": "Alice",
                        "Ronda": "Ronda 1",
                        "Problema": "E",
                        "Link del video": "https://youtu.be/lmnopqrstuv",
                    }
                )

            videos = read_videos(
                csv_path,
                {
                    "contests": ["abc999"],
                    "participants": [{"handle": "Alice"}],
                    "videos": [
                        {"youtubeId": "abcdefghijk", "approved": True},
                    ],
                },
            )

        self.assertEqual(videos[0]["submittedAt"], "2026-12-23T21:18:04-05:00")
        self.assertTrue(videos[0]["approved"])
        self.assertFalse(videos[1]["approved"])
        self.assertNotIn("email", videos[0])


if __name__ == "__main__":
    unittest.main()
