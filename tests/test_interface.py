"""Smoke test of the real interface in a browser: start a game, play a whole hand by clicking.

It catches what the rule tests cannot see: a dialog that never opens, a card that cannot be
clicked, a JavaScript error while drawing. Skipped when Playwright is not installed
(pip install playwright && python -m playwright install chromium).
"""
import os
from pathlib import Path

import pytest

playwright = pytest.importorskip("playwright.sync_api")

INDEX = (Path(__file__).resolve().parent.parent / "web" / "index.html").as_uri()


@pytest.fixture()
def page():
    with playwright.sync_playwright() as p:
        options = {"args": ["--allow-file-access-from-files"]}
        if os.environ.get("BARBU_CHROME"):  # a browser already on the machine
            options["executable_path"] = os.environ["BARBU_CHROME"]
        browser = p.chromium.launch(**options)
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        errors = []
        page.on("pageerror", lambda error: errors.append(f"{error}\n{error.stack}"))
        settings = "{language: 'en', speed: 'instant'}"
        page.add_init_script(f"localStorage.setItem('barbu.settings', JSON.stringify({settings}))")
        page.goto(INDEX)
        page.wait_for_function("window.BarbuApp && document.querySelector('#home:not([hidden])')", timeout=10_000)
        yield page
        browser.close()
        assert errors == [], f"JavaScript errors: {errors}"


def game_phase(page):
    return page.evaluate("""(() => {
        const s = BarbuApp.app.state;
        return s && { phase: s.phase, current: s.current, announcer: s.announcer, hand: s.handIndex };
    })()""")


def start_a_game(page, name="Louis"):
    page.locator("#home").get_by_role("button", name="New game").click()
    page.get_by_label("Your name").fill(name)
    page.get_by_role("button", name="Start").click()


def test_a_whole_hand_can_be_played_with_the_mouse_and_the_keyboard(page):
    start_a_game(page)
    page.get_by_role("button", name="I'm ready").click()
    plays = 0
    for _ in range(600):
        state = game_phase(page)
        if state["hand"] >= 1 or state["phase"] == "handOver":
            break
        contract_buttons = page.locator(".contract-button")
        playable = page.locator("#hand .card.playable")
        pass_button = page.locator(".pass-panel button")
        if state["phase"] == "announcing" and contract_buttons.count():
            contract_buttons.first.click()
        elif pass_button.count() and pass_button.first.is_visible():
            pass_button.first.click()
        elif state["phase"] == "playing" and state["current"] == 0 and playable.count():
            if plays % 2:
                playable.first.click()
            else:  # every other card with the keyboard
                playable.first.focus()
                page.keyboard.press("Enter")
            plays += 1
        page.wait_for_timeout(100)
    else:
        pytest.fail(f"The hand never finished: {game_phase(page)}")
    # The end of the hand is counted on the table, then the summary opens
    page.locator(".dialog .button.primary").wait_for(timeout=15_000)
    totals = page.evaluate("BarbuApp.app.state.totals")
    assert len(totals) == 4


def test_settings_rules_and_tutorial_open_and_close(page):
    for name in ["Settings", "Rules", "Tutorial", "History"]:
        page.locator("#home").get_by_role("button", name=name, exact=True).click()
        page.locator(".dialog").first.wait_for()
        page.keyboard.press("Escape")  # every window closes with Escape
        page.wait_for_timeout(200)
        assert page.locator(".dialog").count() == 0, f"{name} did not close with Escape"


def test_new_game_window_keeps_the_name_and_can_pick_only_dominoes(page):
    page.locator("#home").get_by_role("button", name="New game").click()
    page.get_by_label("Your name").fill("Louis")
    page.get_by_label("Opponent 1").fill("Mamie")
    page.get_by_text("Pick the contracts").click()
    page.get_by_text("4 hands", exact=True).wait_for()  # domino is picked by default: 4 hands
    page.get_by_role("button", name="Start").click()
    page.wait_for_function("BarbuApp.app.state && BarbuApp.app.state.phase === 'sorting'")
    assert page.evaluate("BarbuApp.app.state.mode") == {"contracts": ["domino"], "rounds": 1}
    assert page.evaluate("BarbuApp.app.state.names[1]") == "Mamie"
    assert page.evaluate("BarbuApp.app.settings.name") == "Louis"


@pytest.fixture()
def web_server():
    """The game served over http, so that two tabs share one origin (needed by the local network)."""
    import socket
    import subprocess
    import sys
    import time

    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    web = Path(__file__).resolve().parent.parent / "web"
    server = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1"], cwd=web,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    yield f"http://127.0.0.1:{port}/index.html?net=local"
    server.terminate()


def test_online_table_two_players(web_server):
    """A host and a guest in two tabs (?net=local): the lobby, then two tricks played by both."""
    with playwright.sync_playwright() as p:
        options = {"executable_path": os.environ["BARBU_CHROME"]} if os.environ.get("BARBU_CHROME") else {}
        browser = p.chromium.launch(**options)
        context = browser.new_context(viewport={"width": 1280, "height": 800})
        settings = "JSON.stringify({language: 'en', speed: 'instant'})"
        key = "'barbu.settings'"
        context.add_init_script(f"if (!localStorage.getItem({key})) localStorage.setItem({key}, {settings})")
        host, guest = context.new_page(), context.new_page()
        errors = []
        for page in (host, guest):
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(web_server)
            page.wait_for_function("window.BarbuApp && document.querySelector('#home:not([hidden])')", timeout=15_000)

        host.locator("#home").get_by_role("button", name="Play online").click()
        host.locator(".lobby input.text-input").first.fill("Louis")
        host.locator(".lobby-choice").first.get_by_role("button").click()
        code = host.locator(".table-code strong").inner_text()
        # The host puts a computer player on the seat opposite: the guest gets another seat
        host.get_by_role("button", name="Add an AI").first.click()
        assert host.locator(".lobby-seats li.robot").count() == 1
        guest.locator("#home").get_by_role("button", name="Play online").click()
        guest.locator(".lobby input.text-input").first.fill("Cousin")
        guest.locator(".code-input").fill(code)
        guest.locator(".lobby-choice").nth(1).get_by_role("button").click()
        host.get_by_text("Cousin").first.wait_for(timeout=5_000)
        host.get_by_role("button", name="Start the game").click()
        guest.wait_for_function("BarbuApp.app.state && BarbuApp.app.state.phase === 'sorting'", timeout=5_000)
        for page in (host, guest):
            page.get_by_role("button", name="I'm ready").click()

        for _ in range(400):
            if host.evaluate("BarbuApp.app.state.tricksPlayed >= 2 || BarbuApp.app.state.phase === 'handOver'"):
                break
            for page in (host, guest):
                if page.locator(".contract-button:not([disabled])").count():
                    page.locator(".contract-button:not([disabled])").first.click()
                elif page.locator(".pass-panel button").count():
                    page.locator(".pass-panel button").first.click()
                elif page.locator("#hand .card.playable").count():
                    page.locator("#hand .card.playable").first.focus()
                    page.keyboard.press("Enter")
            host.wait_for_timeout(120)
        else:
            pytest.fail("The online hand did not move on")

        # The guest sees the same game, turned to their seat, and only their own cards
        host.wait_for_timeout(1500)
        seat = guest.evaluate("BarbuApp.app.online.seat")
        assert seat != 2, "the seat with a computer player must not be given to a guest"
        totals = host.evaluate("BarbuApp.app.state.totals")
        assert guest.evaluate("BarbuApp.app.state.totals") == [totals[(i + seat) % 4] for i in range(4)]
        assert guest.evaluate("BarbuApp.app.state.hands.slice(1).flat().every((card) => card === -1)")
        assert guest.evaluate("BarbuApp.app.state.names[0]") == "Cousin"
        browser.close()
        assert errors == [], errors


def test_shuffle_cut_and_deal_are_shown_before_the_hand(page):
    page.evaluate("BarbuApp.app.settings.speed = 'fast'; BarbuApp.app.settings.name = 'Louis'")
    page.evaluate("BarbuApp.startGame(false)")
    page.locator(".deal-deck").wait_for(timeout=3_000)
    roles = page.evaluate("BarbuDealing.roles(BarbuApp.app.state.announcer)")
    assert sorted(roles.values()) == sorted({0, 1, 2, 3} - {page.evaluate("BarbuApp.app.state.announcer")})
    # When it is the player's turn, a button lets them do it
    for _ in range(3):
        button = page.locator(".deal-button")
        try:
            button.wait_for(timeout=2_500)
            button.click()
        except playwright.Error:
            pass
    page.get_by_role("button", name="I'm ready").wait_for(timeout=10_000)
    assert page.locator(".deal-deck").count() == 0


def test_the_coach_shows_bold_cards_not_html_tags(page):
    page.evaluate("Object.assign(BarbuApp.app.settings, { coach: true, name: 'Louis', dealScene: false })")
    page.evaluate("BarbuApp.startGame(false)")
    page.get_by_role("button", name="I'm ready").click()
    for _ in range(200):
        if page.locator("#coach-box:not([hidden])").count():
            break
        if page.locator(".contract-button:not([disabled])").count():
            page.locator(".contract-button:not([disabled])").first.click()
        page.wait_for_timeout(100)
    box = page.locator("#coach-box")
    box.wait_for(timeout=5_000)
    assert "<b>" not in box.inner_text()
    assert box.locator("b").count() >= 2  # "Hint:" and the card
