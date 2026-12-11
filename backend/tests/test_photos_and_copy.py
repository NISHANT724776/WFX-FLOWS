"""Pictures for people and customers; copying a project into an unsaved Draft that is saved or discarded."""
from tests.conftest import settle
from tests.test_access import API, mk_customer, mk_project

PW = "Some-Long-Password-1"
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


def _login(client, email):
    settle(email)
    return {"Authorization": "Bearer " + client.post(f"{API}/auth/login", json={"email": email, "password": PW}).json()["access_token"]}


def test_user_and_customer_pictures(client, admin):
    r = client.post(f"{API}/users", json={"email": "pic@x.example", "full_name": "Pic Person", "password": PW, "account_type": "internal", "designation": "Business analyst"}, headers=admin)
    uid = r.json()["id"]
    other = client.post(f"{API}/users", json={"email": "pic2@x.example", "full_name": "Other", "password": PW, "account_type": "internal", "designation": "Business analyst"}, headers=admin).json()["id"]
    h = _login(client, "pic@x.example")

    bad = client.put(f"{API}/users/{uid}/photo", files={"file": ("x.png", b"not an image", "image/png")}, headers=h)
    assert bad.status_code == 422
    ok = client.put(f"{API}/users/{uid}/photo", files={"file": ("me.png", PNG, "image/png")}, headers=h)
    assert ok.status_code == 200, ok.text
    url = ok.json()["photo_url"]
    assert url and url.startswith(f"/api/v1/users/{uid}/photo")
    got = client.get(f"{API}/users/{uid}/photo", headers=h)
    assert got.status_code == 200 and got.content == PNG and got.headers["content-type"] == "image/png"
    assert client.get(f"{API}/auth/me", headers=h).json()["photo_url"] == url
    assert client.put(f"{API}/users/{other}/photo", files={"file": ("x.png", PNG, "image/png")}, headers=h).status_code == 403  # only your own
    assert client.put(f"{API}/users/{other}/photo", files={"file": ("x.png", PNG, "image/png")}, headers=admin).status_code == 200  # an Admin may set anyone's
    assert client.delete(f"{API}/users/{uid}/photo", headers=h).json()["photo_url"] is None
    assert client.get(f"{API}/users/{uid}/photo", headers=h).status_code == 404

    cust = mk_customer(client, admin, "PIC")
    c = client.put(f"{API}/customers/{cust['id']}/photo", files={"file": ("logo.png", PNG, "image/png")}, headers=admin)
    assert c.status_code == 200 and c.json()["photo_url"], c.text
    assert client.get(f"{API}/customers/{cust['id']}", headers=admin).json()["photo_url"] == c.json()["photo_url"]
    assert client.get(f"{API}/customers/{cust['id']}/photo", headers=admin).content == PNG
    assert client.put(f"{API}/customers/{cust['id']}/photo", files={"file": ("x.png", PNG, "image/png")}, headers=h).status_code == 403  # needs master edit rights
    assert client.delete(f"{API}/customers/{cust['id']}/photo", headers=admin).json()["photo_url"] is None


def test_new_customer_takes_its_id_and_contact(client, admin):
    r = client.post(f"{API}/customers", json={"name": "Contact Co", "code": "CC-01", "contact_name": "Ana", "contact_email": "ana@cc.example", "phone": "+44 20 1234 5678", "whatsapp_number": "+447700900123"}, headers=admin)
    assert r.status_code == 201, r.text
    j = r.json()
    assert (j["code"], j["contact_name"], j["contact_email"], j["phone"], j["whatsapp_number"]) == ("CC-01", "Ana", "ana@cc.example", "+44 20 1234 5678", "+447700900123")
    assert client.post(f"{API}/customers", json={"name": "Again", "code": "CC-01"}, headers=admin).status_code == 409  # the ID is unique


def test_copy_project_is_a_draft_until_saved(client, admin):
    cust = mk_customer(client, admin, "CPY")
    src = mk_project(client, admin, cust, "CPY1")
    t = client.post(f"{API}/projects/{src['id']}/work-items", json={"title": "Kick-off", "planned_start": "2027-01-04", "planned_finish": "2027-01-08"}, headers=admin)
    assert t.status_code == 201, t.text
    sub = client.post(f"{API}/projects/{src['id']}/work-items", json={"title": "Agenda", "parent_id": t.json()["id"]}, headers=admin)
    assert sub.status_code == 201, sub.text
    client.patch(f"{API}/projects/{src['id']}/work-items/{t.json()['id']}", json={"status": "in_progress", "actual_start": "2027-01-04"}, headers=admin)

    r = client.post(f"{API}/projects/{src['id']}/copy", headers=admin)
    assert r.status_code == 201, r.text
    cp = r.json()
    assert cp["copy_pending"] is True and cp["status"] == "DRAFT" and cp["name"] == f"Copy of {src['name']}" and cp["code"] != src["code"]
    assert cp["copied_from"]["id"] == src["id"] and cp["customer_id"] == src["customer_id"]
    items = client.get(f"{API}/projects/{cp['id']}/work-items?size=200", headers=admin).json()["items"]
    by = {i["title"]: i for i in items}
    assert set(by) == {"Kick-off", "Agenda"}
    assert by["Kick-off"]["actual_start"] is None and by["Kick-off"]["status_category"] == "not_started"
    assert by["Agenda"]["parent_id"] == by["Kick-off"]["id"]  # the sub-task hangs under the copied task
    assert client.post(f"{API}/projects/{cp['id']}/copy", headers=admin).status_code == 409  # save it before copying it again

    s = client.post(f"{API}/projects/{cp['id']}/copy/save", json={"name": "Second rollout"}, headers=admin)
    assert s.status_code == 200, s.text
    assert s.json()["copy_pending"] is False and s.json()["name"] == "Second rollout" and s.json()["status"] == "DRAFT"
    assert client.delete(f"{API}/projects/{cp['id']}/copy", headers=admin).status_code == 409  # a saved project is no longer an unsaved copy

    d = client.post(f"{API}/projects/{src['id']}/copy", headers=admin).json()
    assert client.delete(f"{API}/projects/{d['id']}/copy", headers=admin).status_code == 204
    assert client.get(f"{API}/projects/{d['id']}", headers=admin).status_code == 404
    assert len(client.get(f"{API}/projects/{src['id']}/work-items?size=200", headers=admin).json()["items"]) == 2  # the original is untouched


def test_delete_project_with_its_plan(client, admin):
    cust = mk_customer(client, admin, "DEL")
    p = mk_project(client, admin, cust, "DEL1")
    t = client.post(f"{API}/projects/{p['id']}/work-items", json={"title": "Kick-off", "planned_start": "2027-01-04", "planned_finish": "2027-01-08"}, headers=admin).json()
    client.post(f"{API}/projects/{p['id']}/work-items", json={"title": "Agenda", "parent_id": t["id"]}, headers=admin)
    cp = client.post(f"{API}/projects/{p['id']}/copy", headers=admin).json()
    assert client.delete(f"{API}/projects/{p['id']}", headers=admin).status_code == 204
    assert client.get(f"{API}/projects/{p['id']}", headers=admin).status_code == 404
    assert client.get(f"{API}/projects/{cp['id']}", headers=admin).status_code == 200  # the copy stands on its own
    assert client.delete(f"{API}/projects/{cp['id']}", headers=admin).status_code == 204
