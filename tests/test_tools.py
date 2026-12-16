import pytest

from agents_system.tools import Workspace, calculator, can_chi_nam


def test_calculator():
    assert calculator("(120000*0.85)*3") == "306000.0"
    assert calculator("2**10") == "1024"
    with pytest.raises(ValueError):
        calculator("__import__('os')")
    with pytest.raises(ValueError):
        calculator("9**9999")


def test_can_chi():
    assert "Canh Ngọ" in can_chi_nam(1990) and "Lộ Bàng Thổ" in can_chi_nam(1990)
    assert "Giáp Thìn" in can_chi_nam(2024) and "Phú Đăng Hỏa" in can_chi_nam(2024)
    assert "Bính Ngọ" in can_chi_nam(2026)


def test_workspace_sandbox(tmp_path):
    ws = Workspace(tmp_path)
    ws.write("a/b.md", "xin chào")
    assert ws.read("a/b.md") == "xin chào"
    assert "a/b.md" in ws.list()
    with pytest.raises(ValueError):
        ws.write("../escape.txt", "x")
