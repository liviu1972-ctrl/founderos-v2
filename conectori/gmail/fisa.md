# Gmail

## Ce face

Caută și citește emailurile omului, le pune etichete, le mută în coș, scrie ciorne și, cu acordul omului, trimite.

## Ce nu face

Nu ține emailuri în locuri: ce contează pentru o organizație se scrie în taskuri, cazuri sau caiete.

## Limitele cunoscute

- Numele serverului în aplicație se schimbă la o reconectare, deci regulile din aplicație îl scriu generic (`mcp__*__send_message`); în rulările fără om numele e fix (`claude_ai_Gmail`).
- Uneltele noi ale conectorului, care nu sunt în `actiuni.yaml`, trec după modul sesiunii.
