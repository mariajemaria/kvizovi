"""Podaci o nepotpunim testovima za spisak godina i stranicu kviza."""

PARTIAL = {
    ('1', '2022'): (15, 'Изостављен је 12. задатак из збирке.'),
    ('3', '2016'): (25, 'Недостају задаци 7–21 из збирке.'),
}


def quiz_info(grade, year, count):
    expected, note = PARTIAL.get((grade, year), (count, ''))
    if count < expected:
        return f'Непотпун тест · {grade}. разред · {count} од {expected} задатака', note
    return f'Математичко такмичење · {grade}. разред · {count} задатака', ''
