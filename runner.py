"""
Bridge between the Node/Express backend and the LangChain pipeline.

Reads {"topic": "..."} as JSON from stdin, runs the same 4 steps as pipeline.py,
and writes one event per line to stdout, prefixed with a marker so the server
can ignore any stray prints from libraries.

Set MOCK_PIPELINE=1 to run without API keys (great for UI demos/screenshots).
"""
import json
import os
import sys
import time

MARK = "@@EVENT@@ "

# Anything printed by libraries (e.g. rich) goes to stderr, never into the event stream.
_events_out = sys.stdout
sys.stdout = sys.stderr


def emit(**event):
    _events_out.write(MARK + json.dumps(event) + "\n")
    _events_out.flush()


def timed_step(name, fn):
    emit(type="step", step=name, status="running")
    start = time.time()
    try:
        output = fn()
    except Exception as exc:  # report which step failed, then re-raise
        emit(type="step", step=name, status="failed", output=str(exc))
        raise
    emit(
        type="step",
        step=name,
        status="done",
        output=output,
        durationMs=int((time.time() - start) * 1000),
    )
    return output


def run_mock(topic):
    time.sleep(1.2)
    search = (
        f"Title: Overview of {topic}\nURL: https://example.com/overview\n"
        f"Snippet: A broad introduction to {topic} and why it matters.\n\n----\n"
        f"Title: Recent developments in {topic}\nURL: https://example.org/recent\n"
        f"Snippet: Latest trends, benchmarks and open problems."
    )
    yield "search", search
    time.sleep(1.2)
    yield "read", f"Scraped text about {topic}: key definitions, history and current challenges..."
    time.sleep(1.5)
    yield "write", (
        f"# {topic}\n\n## Introduction\nThis is a demo report generated in mock mode.\n\n"
        "## Key Findings\n1. **Finding one** - explanation.\n2. **Finding two** - explanation.\n"
        "3. **Finding three** - explanation.\n\n## Conclusion\nMock mode lets you build the UI without API keys.\n\n"
        "## Sources\n- https://example.com/overview\n- https://example.org/recent"
    )
    time.sleep(1)
    yield "critic", (
        "Score: 8/10\n\nStrengths:\n- Clear structure\n- Covers the topic well\n\n"
        "Areas to Improve:\n- Add more primary sources\n- Include concrete data\n\n"
        "One line verdict:\nSolid draft that would benefit from deeper sourcing."
    )


def run_real(topic):
    # Imported lazily so mock mode works without the heavy dependencies installed.
    from agents import build_reader_agent, build_search_agent, critic_chain, writer_chain

    search = timed_step(
        "search",
        lambda: build_search_agent()
        .invoke({"messages": [("user", f"Find recent, reliable and detailed information about: {topic}")]})[
            "messages"
        ][-1]
        .content,
    )
    read = timed_step(
        "read",
        lambda: build_reader_agent()
        .invoke(
            {
                "messages": [
                    (
                        "user",
                        f"Based on the following search results about '{topic}', "
                        f"pick the most relevant URL and scrape it for deeper content.\n\n"
                        f"Search Results:\n{search[:800]}",
                    )
                ]
            }
        )["messages"][-1]
        .content,
    )
    research = f"SEARCH RESULTS : \n {search} \n\nDETAILED SCRAPED CONTENT : \n {read}"
    report = timed_step("write", lambda: writer_chain.invoke({"topic": topic, "research": research}))
    timed_step("critic", lambda: critic_chain.invoke({"report": report}))


def main():
    topic = json.loads(sys.stdin.read())["topic"]

    if os.getenv("MOCK_PIPELINE") == "1":
        for step, output in run_mock(topic):
            emit(type="step", step=step, status="running")
            emit(type="step", step=step, status="done", output=output, durationMs=1000)
    else:
        run_real(topic)

    emit(type="done")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        emit(type="error", message=f"{type(exc).__name__}: {exc}")
        sys.exit(1)

