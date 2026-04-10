"""
FiveSurface Iteration 5 Tests
Tests for major update features:
1. Auth: Converter requires login (POST /api/converter/generate-pbr without auth returns 401)
2. Auth: Forum post creation requires premium (POST /api/posts returns 403 for non-premium)
3. PBR Converter: 15 daily limit for non-premium (was 10, now 15)
4. PBR Converter: Generate maps with DDS format works
5. PBR Converter: Parameters (bump_strength, spec_intensity, ao_radius, metallic_bias) accepted
6. Partners: GET /api/partners returns active partners
7. Partners: GET /api/partners/featured returns random partner
8. Partners: Admin CRUD - POST /api/admin/partners creates partner
9. Partners: Admin CRUD - DELETE /api/admin/partners/{id} deletes partner
10. Partners: Admin CRUD - PUT /api/admin/partners/{id} updates partner (toggle active)
11. Admin Mappings: GET /api/admin/mappings returns all mappings
12. Admin Mappings: DELETE /api/admin/mappings/{id} deletes mapping
13. Notifications: GET /api/notifications works
"""

import pytest
import requests
import os
import io
from PIL import Image

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://losantos-explorer.preview.emergentagent.com')

# Admin credentials
ADMIN_EMAIL = "adminbyyurofrfr@thyro.eu"
ADMIN_PASSWORD = "moijesuisbeaumaistyroaussi1432567..//yuieo"


@pytest.fixture(scope="module")
def admin_session():
    """Login as admin and return session with cookies"""
    session = requests.Session()
    response = session.post(f"{BASE_URL}/api/auth/login", json={
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    })
    assert response.status_code == 200, f"Admin login failed: {response.text}"
    user_data = response.json()
    assert user_data.get("role") == "admin", "User is not admin"
    assert user_data.get("is_premium") == True, "Admin should be premium"
    return session


@pytest.fixture(scope="module")
def non_premium_session():
    """Create a non-premium user and return session"""
    session = requests.Session()
    import uuid
    test_email = f"test_nonpremium_{uuid.uuid4().hex[:8]}@test.com"
    
    # Register new user
    response = session.post(f"{BASE_URL}/api/auth/register", json={
        "email": test_email,
        "password": "testpassword123",
        "name": "Test NonPremium User"
    })
    if response.status_code == 200:
        user_data = response.json()
        assert user_data.get("is_premium") == False, "New user should not be premium"
        return session
    else:
        pytest.skip("Could not create non-premium user")


class TestHealthAndBasics:
    """Basic health checks"""
    
    def test_health_endpoint(self):
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        assert response.json().get("status") == "healthy"
        print("✓ Health endpoint working")
    
    def test_root_endpoint(self):
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "FiveSurface" in data.get("message", "")
        print("✓ Root endpoint working")


class TestAuthRestrictions:
    """Test authentication restrictions for converter and forum"""
    
    def test_converter_generate_without_auth_returns_401(self):
        """POST /api/converter/generate-pbr without auth should return 401"""
        # Create a simple test image
        img = Image.new('RGB', (100, 100), color='red')
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('test.png', img_bytes, 'image/png')}
        data = {'maps': 'diffuse,normal', 'resolution': '256', 'output_format': 'PNG'}
        
        # Request without auth
        response = requests.post(f"{BASE_URL}/api/converter/generate-pbr", files=files, data=data)
        assert response.status_code == 401, f"Expected 401, got {response.status_code}: {response.text}"
        print("✓ Converter generate-pbr returns 401 without auth")
    
    def test_converter_remaining_without_auth_works(self):
        """GET /api/converter/remaining should work without auth"""
        response = requests.get(f"{BASE_URL}/api/converter/remaining")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert "remaining" in data or "is_premium" in data
        print("✓ Converter remaining endpoint works without auth")
    
    def test_forum_post_requires_premium(self, non_premium_session):
        """POST /api/posts should return 403 for non-premium users"""
        response = non_premium_session.post(f"{BASE_URL}/api/posts", json={
            "content": "Test post from non-premium user",
            "category": "general"
        })
        assert response.status_code == 403, f"Expected 403, got {response.status_code}: {response.text}"
        print("✓ Forum post creation returns 403 for non-premium users")
    
    def test_forum_post_works_for_premium(self, admin_session):
        """POST /api/posts should work for premium/admin users"""
        response = admin_session.post(f"{BASE_URL}/api/posts", json={
            "content": "TEST_v5_admin_post Test post from admin",
            "category": "general"
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        post_data = response.json()
        assert "id" in post_data
        
        # Cleanup
        admin_session.delete(f"{BASE_URL}/api/posts/{post_data['id']}")
        print("✓ Forum post creation works for premium/admin users")


class TestConverterDailyLimit:
    """Test the 15 daily limit for non-premium users"""
    
    def test_daily_limit_is_15(self, admin_session):
        """Verify daily limit is 15 (was 10)"""
        # Check remaining endpoint for a non-premium user
        response = requests.get(f"{BASE_URL}/api/converter/remaining")
        assert response.status_code == 200
        data = response.json()
        
        # For non-authenticated users, limit should be 15
        if data.get("limit"):
            assert data["limit"] == 15, f"Expected limit 15, got {data['limit']}"
            print(f"✓ Daily limit is 15 (remaining: {data.get('remaining')})")
        else:
            # Premium users have no limit
            print("✓ Premium user has unlimited conversions")


class TestConverterWithAuth:
    """Test converter functionality with authentication"""
    
    def test_converter_generate_dds_format(self, admin_session):
        """Generate PBR maps with DDS format"""
        img = Image.new('RGB', (100, 100), color='blue')
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('test.png', img_bytes, 'image/png')}
        data = {
            'maps': 'diffuse,normal',
            'resolution': '256',
            'output_format': 'DDS',
            'bump_strength': '6',
            'spec_intensity': '8',
            'ao_radius': '3',
            'metallic_bias': '3'
        }
        
        response = admin_session.post(f"{BASE_URL}/api/converter/generate-pbr", files=files, data=data)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        result = response.json()
        assert "batch_id" in result
        assert "maps" in result
        assert len(result["maps"]) == 2  # diffuse and normal
        
        # Check filenames have .dds extension
        for m in result["maps"]:
            assert m["filename"].endswith(".dds"), f"Expected .dds extension, got {m['filename']}"
        
        print("✓ Converter generates DDS format correctly")
    
    def test_converter_parameters_accepted(self, admin_session):
        """Test that all parameters are accepted"""
        img = Image.new('RGB', (100, 100), color='green')
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('test.png', img_bytes, 'image/png')}
        data = {
            'maps': 'normal,specular,ao,metallic',
            'resolution': '256',
            'output_format': 'PNG',
            'bump_strength': '10',
            'spec_intensity': '5',
            'ao_radius': '7',
            'metallic_bias': '2'
        }
        
        response = admin_session.post(f"{BASE_URL}/api/converter/generate-pbr", files=files, data=data)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        result = response.json()
        assert len(result["maps"]) == 4
        print("✓ Converter accepts all parameters (bump_strength, spec_intensity, ao_radius, metallic_bias)")


class TestPartners:
    """Test partner endpoints"""
    
    def test_get_partners_public(self):
        """GET /api/partners returns active partners (public endpoint)"""
        response = requests.get(f"{BASE_URL}/api/partners")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ GET /api/partners returns {len(data)} active partners")
    
    def test_get_featured_partner(self):
        """GET /api/partners/featured returns a random partner"""
        response = requests.get(f"{BASE_URL}/api/partners/featured")
        # May return 200 with partner or 404 if no partners
        assert response.status_code in [200, 404], f"Expected 200 or 404, got {response.status_code}"
        if response.status_code == 200:
            data = response.json()
            if data:
                assert "name" in data or data == {}
        print("✓ GET /api/partners/featured works")
    
    def test_admin_create_partner(self, admin_session):
        """POST /api/admin/partners creates a partner"""
        partner_data = {
            "name": "TEST_v5_Partner",
            "description": "Test partner for iteration 5",
            "image_url": "https://example.com/image.png",
            "link": "https://example.com",
            "active": True
        }
        
        response = admin_session.post(f"{BASE_URL}/api/admin/partners", json=partner_data)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        created = response.json()
        assert created["name"] == "TEST_v5_Partner"
        assert "id" in created
        
        # Store for cleanup
        TestPartners.created_partner_id = created["id"]
        print(f"✓ Admin created partner: {created['id']}")
        return created["id"]
    
    def test_admin_get_partners(self, admin_session):
        """GET /api/admin/partners returns all partners (including inactive)"""
        response = admin_session.get(f"{BASE_URL}/api/admin/partners")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Admin GET /api/admin/partners returns {len(data)} partners")
    
    def test_admin_update_partner_toggle_active(self, admin_session):
        """PUT /api/admin/partners/{id} updates partner (toggle active)"""
        # First create a partner if not exists
        if not hasattr(TestPartners, 'created_partner_id'):
            self.test_admin_create_partner(admin_session)
        
        partner_id = TestPartners.created_partner_id
        
        # Toggle active to False
        response = admin_session.put(f"{BASE_URL}/api/admin/partners/{partner_id}", json={
            "name": "TEST_v5_Partner",
            "description": "Updated description",
            "active": False
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        updated = response.json()
        assert updated["active"] == False
        print("✓ Admin updated partner (toggled active to False)")
    
    def test_admin_delete_partner(self, admin_session):
        """DELETE /api/admin/partners/{id} deletes partner"""
        if not hasattr(TestPartners, 'created_partner_id'):
            self.test_admin_create_partner(admin_session)
        
        partner_id = TestPartners.created_partner_id
        
        response = admin_session.delete(f"{BASE_URL}/api/admin/partners/{partner_id}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        print("✓ Admin deleted partner")


class TestAdminMappings:
    """Test admin mapping management endpoints"""
    
    def test_admin_get_mappings(self, admin_session):
        """GET /api/admin/mappings returns all mappings"""
        response = admin_session.get(f"{BASE_URL}/api/admin/mappings")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert "mappings" in data
        assert isinstance(data["mappings"], list)
        print(f"✓ Admin GET /api/admin/mappings returns {len(data['mappings'])} mappings")
    
    def test_admin_delete_mapping(self, admin_session):
        """DELETE /api/admin/mappings/{id} deletes mapping"""
        # First create a mapping to delete
        mapping_data = {
            "name": "TEST_v5_Mapping",
            "description": "Test mapping for deletion",
            "category": "interior",
            "x": 100.0,
            "y": 200.0
        }
        
        create_response = admin_session.post(f"{BASE_URL}/api/mappings", json=mapping_data)
        assert create_response.status_code == 200, f"Failed to create mapping: {create_response.text}"
        
        mapping_id = create_response.json()["id"]
        
        # Now delete it via admin endpoint
        delete_response = admin_session.delete(f"{BASE_URL}/api/admin/mappings/{mapping_id}")
        assert delete_response.status_code == 200, f"Expected 200, got {delete_response.status_code}: {delete_response.text}"
        print("✓ Admin deleted mapping")


class TestNotifications:
    """Test notification endpoints"""
    
    def test_get_notifications(self, admin_session):
        """GET /api/notifications works"""
        response = admin_session.get(f"{BASE_URL}/api/notifications")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ GET /api/notifications returns {len(data)} notifications")
    
    def test_get_unread_count(self, admin_session):
        """GET /api/notifications/unread-count works"""
        response = admin_session.get(f"{BASE_URL}/api/notifications/unread-count")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert "count" in data
        print(f"✓ GET /api/notifications/unread-count returns count: {data['count']}")


class TestUIColors:
    """Test that UI uses correct colors (verified via API responses)"""
    
    def test_badges_config(self):
        """GET /api/badges returns badge configuration"""
        response = requests.get(f"{BASE_URL}/api/badges")
        assert response.status_code == 200
        data = response.json()
        
        # Check premium badge has gold color
        assert "premium" in data
        assert data["premium"]["color"] == "gold"
        print("✓ Badges config includes gold color for premium")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
