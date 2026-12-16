from app.services.chunking_service import chunk_page, chunk_pages
from app.services.pdf_service import PageText


def words(n: int, prefix: str = "w") -> str:
    return " ".join(f"{prefix}{i}" for i in range(n))


def test_short_page_is_a_single_chunk():
    assert chunk_page("One sentence. Two sentences.", size=50, overlap=10) == ["One sentence. Two sentences."]


def test_chunks_respect_size_and_overlap():
    sentences = [f"Sentence {i} has exactly six words." for i in range(40)]  # 6 words each
    chunks = chunk_page(" ".join(sentences), size=30, overlap=12)

    assert len(chunks) > 1
    assert all(len(c.split()) <= 30 for c in chunks)
    # Consecutive chunks share overlapping sentences.
    for a, b in zip(chunks, chunks[1:]):
        assert a.split(". ")[-1].rstrip(".") in b


def test_very_long_sentence_is_split():
    chunks = chunk_page(words(250), size=100, overlap=0)
    assert [len(c.split()) for c in chunks] == [100, 100, 50]


def test_chunks_never_span_pages_and_keep_page_numbers():
    pages = [PageText(1, words(120, "a")), PageText(4, "Short page four.")]
    chunks = chunk_pages(pages, size=50, overlap=10)

    assert {c.page_number for c in chunks} == {1, 4}
    assert [c.chunk_index for c in chunks] == list(range(len(chunks)))
    assert all("a" not in c.content.split()[0] for c in chunks if c.page_number == 4)


def test_no_duplicate_overlap_only_tail():
    chunks = chunk_page("A b c d e. F g h i j.", size=5, overlap=5)
    assert chunks == ["A b c d e.", "F g h i j."]
