import unittest
from unittest.mock import patch

from demo_ui import phone_demo


class PhoneDemoTest(unittest.TestCase):
    def test_lan_choice(self):
        hosts = [(0, 0, 0, "", (ip, 0)) for ip in (
            "127.0.0.1", "0.0.0.0", "192.168.1.2", "169.254.8.1", "203.0.113.11",
            "172.16.1.3", "10.0.0.5", "192.168.1.2")]
        with patch("socket.getaddrinfo", return_value=hosts):
            self.assertEqual(phone_demo.lan_addresses(), ["10.0.0.5", "172.16.1.3", "192.168.1.2"])

    def test_no_automatic_sharing(self):
        with patch.object(phone_demo, "lan_addresses", return_value=["192.168.1.2"]), \
                patch.object(phone_demo, "launch") as launch, patch("builtins.print"):
            for selection in ("", "0", "2"):
                with patch("builtins.input", return_value=selection):
                    phone_demo.main()
            launch.assert_not_called()

    def test_three_codes(self):
        origin = "http://192.168.1.2:8518"
        page = phone_demo.setup_page(origin)
        self.assertEqual(page.count("data:image/png;base64,"), 3)
        for key in phone_demo.TAGS:
            self.assertIn(f'href="{origin}/?cup={key}"', page)
        self.assertIn(f'href="{origin}/"', page)
        self.assertNotIn("127.0.0.1", page)
