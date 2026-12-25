"""Podaci o nepotpunim testovima za spisak godina i stranicu kviza."""

PARTIAL = {
    ('1', '2022'): (15, 'Изостављен је 12. задатак из збирке.'),
    ('3', '2016'): (25, 'Недостају задаци 7–21 из збирке.'),
    ('6', '2010'): (25, 'Недостају задаци 11–16 из теста.'),
    ('8', '2010'): (25, 'Недостају задаци 22 и 23 из теста.'),
}


def quiz_info(grade, year, count, with_grade=True):
    """(podnaslov, napomena). with_grade=False izostavlja razred (kartice na stranici razreda).
    Broj i rec koja ide uz njega spojeni su sa &nbsp; da se ne prelome u dva reda."""
    expected, note = PARTIAL.get((grade, year), (count, ''))
    g = f' · {grade}.&nbsp;разред' if with_grade else ''
    if count < expected:
        return f'Непотпун тест{g} · {count}&nbsp;од&nbsp;{expected}&nbsp;задатака', note
    return f'Математичко такмичење{g} · {count}&nbsp;задатака', ''
