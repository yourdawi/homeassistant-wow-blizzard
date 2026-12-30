"""Tests for equipment parsing: enchantments, sockets, gems, and transmogrifications."""

import pytest
import json
from pathlib import Path
from custom_components.wow_blizzard.sensor import WoWDataUpdateCoordinator

# basic testing using prepared data  
def test_parse_equipment_enchantment_and_transmog():
    """Extract permanent enchantment_id and transmog item ID while filtering invalid entries."""
    equipment = {
        "equipped_items": [
            {
                "slot": {"type": "MAIN_HAND", "name": "Main Hand"},
                "quality": {"type": "EPIC", "name": "Epic"},
                "name": "Thunderfury, Blessed Blade of the Windseeker",
                "item": {"id": 19019},
                "media": {"id": 19019},
                "level": {"value": 80},
                "stats": [
                    {"type": {"type": "STAMINA", "name": "Stamina"}, "value": 32},
                    {"type": {"type": "AGILITY", "name": "Agility"}, "value": 18},
                ],
                "enchantments": [
                    {
                        "display_string": "Sharpened +8 Damage",
                        "enchantment_id": 2506,
                        "enchantment_slot": {"id": 1, "type": "TEMPORARY"},
                    },
                    {
                        "display_string": "Enchanted: Crusader",
                        "enchantment_id": 1900,
                        "enchantment_slot": {"id": 0, "type": "PERMANENT"},
                    },
                ],
                "transmog": {
                    "item": {"id": 32837, "name": "Warglaive of Azzinoth"},
                    "item_modified_appearance_id": 99999,
                },
            },
            {
                "slot": {"type": "HEAD", "name": "Head"},
                "quality": {"type": "RARE", "name": "Rare"},
                "name": "Plain Helm",
                "item": {"id": 1234},
                "enchantments": [
                    {
                        "enchantment_id": True,
                        "enchantment_slot": {"id": 0, "type": "PERMANENT"},
                    },
                    {
                        "enchantment_id": 0,
                        "enchantment_slot": {"id": 0, "type": "PERMANENT"},
                    },
                ],
                "transmog": {"item": {"id": -5, "name": "Invalid"}},
            },
            {
                "slot": {"type": "CHEST", "name": "Chest"},
                "quality": {"type": "UNCOMMON", "name": "Uncommon"},
                "name": "Tunic",
                "item": {"id": 5678},
            },
        ]
    }

    parsed = WoWDataUpdateCoordinator._parse_equipment(equipment)
    assert len(parsed) == 3

    weapon, helm, chest = parsed
    assert weapon["slot"] == "Main Hand"
    assert weapon["slot_type"] == "MAIN_HAND"
    assert weapon["quality"] == "Epic"
    assert weapon["name"] == "Thunderfury, Blessed Blade of the Windseeker"
    assert weapon["item_id"] == 19019
    assert weapon["media_id"] == 19019
    assert weapon["item_level"] == 80
    assert weapon["stats"] == {"Stamina": 32, "Agility": 18}
    assert weapon["enchantment_id"] == 1900
    assert weapon["has_enchant"] is True
    assert weapon["transmog"] == "Warglaive of Azzinoth"
    assert weapon["transmog_id"] == 32837

    assert helm["enchantment_id"] is None
    assert helm["has_enchant"] is False
    assert helm["transmog"] is None
    assert helm["transmog_id"] is None

    assert chest["enchantment_id"] is None
    assert chest["has_enchant"] is False
    assert chest["transmog"] is None
    assert chest["transmog_id"] is None


def test_parse_equipment_forever_sample_items():
    """Verify parsing of real WoW Forever equipped items with permanent enchants and transmogs."""
    equipment = {
        "equipped_items": [
            {
                "item": {"id": 270000},
                "slot": {"type": "CHEST", "name": "Chest"},
                "quality": {"type": "UNCOMMON", "name": "Uncommon"},
                "name": "Apprentice Wizard's Gown",
                "level": {"value": 13},
                "enchantments": [
                    {
                        "display_string": "Enchanted: Intellect +2",
                        "source_item": {"name": "Enchant Chest - Minor Intellect", "id": 273462},
                        "enchantment_id": 24,
                        "enchantment_slot": {"id": 0, "type": "PERMANENT"},
                    }
                ],
            },
            {
                "item": {"id": 6537},
                "slot": {"type": "FEET", "name": "Feet"},
                "context": 0,
                "bonus_list": [12730],
                "quality": {"type": "UNCOMMON", "name": "Uncommon"},
                "name": "Willow Boots of Spirit",
                "level": {"value": 15},
            },
            {
                "item": {"id": 4308},
                "slot": {"type": "WRIST", "name": "Wrist"},
                "quality": {"type": "UNCOMMON", "name": "Uncommon"},
                "name": "Green Linen Bracers",
                "level": {"value": 12},
                "enchantments": [
                    {
                        "display_string": "Enchanted: Defense +3",
                        "source_item": {"name": "Enchant Bracer - Minor Deflect", "id": 273461},
                        "enchantment_id": 924,
                        "enchantment_slot": {"id": 0, "type": "PERMANENT"},
                    }
                ],
            },
            {
                "item": {"id": 859},
                "slot": {"type": "SHIRT", "name": "Shirt"},
                "quality": {"type": "COMMON", "name": "Common"},
                "name": "Fine Cloth Shirt",
                "transmog": {
                    "item": {"name": "Neophyte's Shirt", "id": 53},
                    "display_string": "Transmogrified to:\nNeophyte's Shirt",
                    "item_modified_appearance_id": 156054,
                },
            },
        ]
    }

    chest, feet, wrist, shirt = WoWDataUpdateCoordinator._parse_equipment(equipment)
    assert chest["item_id"] == 270000
    assert chest["item_level"] == 13
    assert chest["enchantment_id"] == 24
    assert chest["transmog"] is None

    assert feet["item_id"] == 6537
    assert feet["item_level"] == 15
    assert feet["enchantment_id"] is None
    assert feet["transmog"] is None

    assert wrist["item_id"] == 4308
    assert wrist["item_level"] == 12
    assert wrist["enchantment_id"] == 924
    assert wrist["transmog"] is None

    assert shirt["item_id"] == 859
    assert shirt["item_level"] is None
    assert shirt["transmog"] == "Neophyte's Shirt"
    assert shirt["transmog_id"] == 53


def test_parse_equipment_sockets_gems_and_enchant_flags():
    """Verify socket/gem counts, normalized socket entries, empty sockets, and enchant flags."""
    equipment = {
        "equipped_items": [
            {
                "slot": {"type": "FINGER_1", "name": "Finger 1"},
                "quality": {"type": "EPIC", "name": "Epic"},
                "name": "Socketed Ring",
                "item": {"id": 9001},
                "enchantments": [
                    {
                        "enchantment_id": 6581,
                        "enchantment_slot": {"id": 0, "type": "PERMANENT"},
                    }
                ],
                "sockets": [
                    {
                        "socket_type": {"type": "PRISMATIC"},
                        "item": {"id": 192985, "name": "Keen Neltharite"},
                        "display_string": "+12 Mastery",
                    },
                    {"socket_type": {"type": "PRISMATIC"}},
                ],
            },
            {
                "slot": {"type": "FINGER_2", "name": "Finger 2"},
                "quality": {"type": "RARE", "name": "Rare"},
                "name": "Unsocketed Ring",
                "item": {"id": 9002},
            },
            {
                "slot": {"type": "NECK", "name": "Neck"},
                "quality": {"type": "EPIC", "name": "Epic"},
                "name": "Full Locket",
                "item": {"id": 9003},
                "enchantments": [
                    {
                        "enchantment_id": 123,
                        "enchantment_slot": {"id": 1, "type": "TEMPORARY"},
                    }
                ],
                "sockets": [
                    {"socket_type": {"type": "PRISMATIC"}, "item": {"id": 192985, "name": "Keen Neltharite"}},
                    {"socket_type": {"type": "PRISMATIC"}, "item": {"id": 192900, "name": "Crafty Alexstraszite"}},
                ],
            },
        ]
    }

    ring1, ring2, neck = WoWDataUpdateCoordinator._parse_equipment(equipment)

    assert ring1["has_enchant"] is True
    assert ring1["socket_count"] == 2
    assert ring1["gem_count"] == 1
    assert ring1["has_empty_socket"] is True
    assert ring1["sockets"] == [
        {
            "socket_type": "PRISMATIC",
            "item_id": 192985,
            "name": "Keen Neltharite",
            "display_string": "+12 Mastery",
        },
        {
            "socket_type": "PRISMATIC",
            "item_id": None,
            "name": None,
            "display_string": None,
        },
    ]

    assert ring2["has_enchant"] is False
    assert ring2["socket_count"] == 0
    assert ring2["gem_count"] == 0
    assert ring2["has_empty_socket"] is False
    assert ring2["sockets"] == []

    assert neck["has_enchant"] is False
    assert neck["socket_count"] == 2
    assert neck["gem_count"] == 2
    assert neck["has_empty_socket"] is False


def test_parse_equipment_edge_cases_and_malformed_inputs():
    """Handle empty payloads, non-dict entries, malformed sockets/enchantments, and partial transmogs."""
    assert WoWDataUpdateCoordinator._parse_equipment({}) == []
    assert WoWDataUpdateCoordinator._parse_equipment({"equipped_items": []}) == []
    assert WoWDataUpdateCoordinator._parse_equipment(None) == []

    equipment = {
        "equipped_items": [
            "not-a-dict-item",
            {
                "slot": {"type": "TRINKET_1", "name": "Trinket 1"},
                "quality": {"type": "EPIC", "name": "Epic"},
                "name": "Malformed Item",
                "item": {"id": 7777},
                "sockets": None,
                "enchantments": [
                    {"enchantment_id": "invalid"},
                    {"enchantment_id": 999, "enchantment_slot": {"id": 1, "type": "TEMPORARY"}},
                    {"enchantment_id": 500, "enchantment_slot": {"id": 0, "type": "PERMANENT"}},
                    {"enchantment_id": 600, "enchantment_slot": {"id": 0, "type": "PERMANENT"}},
                ],
                "transmog": {},
            },
            {
                "slot": {"type": "TRINKET_2", "name": "Trinket 2"},
                "quality": {"type": "RARE", "name": "Rare"},
                "name": "Invalid Gem Socket Item",
                "item": {"id": 7778},
                "sockets": [
                    {"socket_type": {"type": "PRISMATIC"}, "item": {"id": 0, "name": "Zero Gem"}},
                    {"socket_type": {"type": "PRISMATIC"}, "item": {"name": "Nameless Gem"}},
                ],
                "transmog": {"item": {"id": 4444}},
            },
        ]
    }

    trinket1, trinket2 = WoWDataUpdateCoordinator._parse_equipment(equipment)

    assert trinket1["enchantment_id"] == 500
    assert trinket1["has_enchant"] is True
    assert trinket1["socket_count"] == 0
    assert trinket1["gem_count"] == 0
    assert trinket1["has_empty_socket"] is False
    assert trinket1["transmog"] is None
    assert trinket1["transmog_id"] is None

    assert trinket2["gem_count"] == 0
    assert trinket2["socket_count"] == 2
    assert trinket2["has_empty_socket"] is True
    assert trinket2["sockets"][0]["item_id"] is None
    assert trinket2["sockets"][0]["name"] is None
    assert trinket2["sockets"][1]["item_id"] is None
    assert trinket2["transmog_id"] == 4444
    assert trinket2["transmog"] is None


@pytest.mark.parametrize("bad_input", ["not-a-dict", 123])
def test_parse_equipment_non_dict_truthy_payloads(bad_input):
    """Raise AttributeError for truthy non-mapping payloads under current parsing logic."""
    with pytest.raises(AttributeError):
        WoWDataUpdateCoordinator._parse_equipment(bad_input)


def test_parse_equipment_empty_list_payload():
    """Return an empty list for falsy/empty list input due to fallback handling."""
    assert WoWDataUpdateCoordinator._parse_equipment([]) == []


# test on real API payloads

FIXTURES_DIR = Path(__file__).parent / "fixtures"

def _load_fixture(name: str) -> dict:
    return json.loads((FIXTURES_DIR / name).read_text(encoding="utf-8"))

def test_parse_equipment_immutables_real_retail_return():
  # retail character (retaildhdummy, fetched on 2026-12-30T02:22:00Z)
  # https://us.api.blizzard.com/profile/wow/character/illidan/retaildhdummy/equipment?namespace=profile-us&locale=en_US
  payload = _load_fixture("equipment_sample_retail.json")
  parsed = WoWDataUpdateCoordinator._parse_equipment(payload)

  assert parsed
  for entry in parsed:
      assert isinstance(entry["slot"], str) and entry["slot"]
      assert isinstance(entry["socket_count"], int)
      assert isinstance(entry["gem_count"], int)
      assert entry["gem_count"] <= entry["socket_count"]
      if entry["enchantment_id"] is not None:
        assert isinstance(entry["enchantment_id"], int) and not isinstance(entry["enchantment_id"], bool)
        assert entry["has_enchant"]
      if entry["transmog_id"] is not None:
        assert isinstance(entry["transmog_id"], int) and not isinstance(entry["transmog_id"], bool)

def test_parse_equipment_immutables_real_classic_progression_return():
  # classic-progression character (fetched on 2026-12-30T02:35:00Z)
  # https://us.api.blizzard.com/profile/wow/character/raden/classicwarlockdummy/equipment?namespace=profile-classic-us&locale=en_US
  payload = _load_fixture("equipment_sample_classic.json")
  parsed = WoWDataUpdateCoordinator._parse_equipment(payload)

  assert parsed
  for entry in parsed:
      assert isinstance(entry["slot"], str) and entry["slot"]
      # sockets are sometimes not returned for classic items even though they have them
      assert isinstance(entry["socket_count"], int)
      assert isinstance(entry["gem_count"], int)
      assert entry["gem_count"] <= entry["socket_count"]
      if entry["enchantment_id"] is not None:
        assert isinstance(entry["enchantment_id"], int) and not isinstance(entry["enchantment_id"], bool)
        assert entry["has_enchant"]
      if entry["transmog_id"] is not None:
        assert isinstance(entry["transmog_id"], int) and not isinstance(entry["transmog_id"], bool)
        assert isinstance(entry["transmog"], str) and entry["transmog"]
        
def test_parse_equipment_immutables_real_forever_return():
  # forever character (fetched on 2026-12-30T02:41:00Z)
  # https://eu.api.blizzard.com/profile/wow/character//foreverdruid-dummy/equipment?namespace=profile-forever-eu&locale=en


  payload = _load_fixture("equipment_sample_classic.json")
  parsed = WoWDataUpdateCoordinator._parse_equipment(payload)

  assert parsed
  for entry in parsed:
      assert isinstance(entry["slot"], str) and entry["slot"]
      # no sockets/gems in Forever
      assert entry["sockets"] == []
      assert isinstance(entry["socket_count"], int) and  entry["socket_count"] == 0
      assert isinstance(entry["gem_count"], int) and  entry["gem_count"] == 0
      assert entry["gem_count"] <= entry["socket_count"]
      
      if entry["enchantment_id"] is not None:
        assert isinstance(entry["enchantment_id"], int) and not isinstance(entry["enchantment_id"], bool)
        assert entry["has_enchant"]
      if entry["transmog_id"] is not None:
        assert isinstance(entry["transmog_id"], int) and not isinstance(entry["transmog_id"], bool)
        assert isinstance(entry["transmog"], str) and entry["transmog"]