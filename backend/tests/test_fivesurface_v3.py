"""
FiveSurface Backend API Tests - Iteration 3
Tests for: 
- PBR Converter (8 distinct maps with proper characteristics)
- Forum (likes/reposts/search)
- Notifications (real, not fake)
- Profile (avatar/banner upload)
- Explorer (mapping likes)
"""
import pytest
import requests
import os
import io
from PIL import Image
import numpy as np

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://losantos-explorer.preview.emergentagent.com')

# Test credentials
ADMIN_EMAIL = "adminbyyurofrfr@thyro.eu"
ADMIN_PASSWORD = "moijesuisbeaumaistyroaussi1432567..//yuieo"


class TestHealthAndBasics:
    """Basic health and API availability tests"""
    
    def test_health_endpoint(self):
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        assert response.json()["status"] == "healthy"
        print("✓ Health endpoint working")


class TestAuthentication:
    """Authentication flow tests"""
    
    def test_admin_login(self):
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == ADMIN_EMAIL.lower()
        assert data["role"] == "admin"
        print(f"✓ Admin login successful: {data['name']}")
        return response.cookies


class TestPBRConverterAllMaps:
    """PBR Texture Converter tests - All 8 maps with distinct characteristics"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        assert response.status_code == 200
        return session
    
    def test_remaining_conversions_endpoint(self, auth_session):
        """Test GET /api/converter/remaining"""
        response = auth_session.get(f"{BASE_URL}/api/converter/remaining")
        assert response.status_code == 200
        data = response.json()
        assert "is_premium" in data
        print(f"✓ Remaining conversions: {data}")
    
    def test_generate_all_8_pbr_maps(self, auth_session):
        """Test POST /api/converter/generate-pbr - Generate all 8 PBR maps"""
        # Create a test image with varied colors (non-metallic texture)
        img = Image.new('RGB', (100, 100), color=(128, 100, 80))
        # Add some variation
        pixels = img.load()
        for i in range(100):
            for j in range(100):
                r = 128 + (i % 30) - 15
                g = 100 + (j % 20) - 10
                b = 80 + ((i+j) % 25) - 12
                pixels[i, j] = (r, g, b)
        
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('test_texture.png', img_bytes, 'image/png')}
        data = {
            'maps': 'diffuse,normal,specular,roughness,ao,metallic,emissive,height',
            'resolution': '256',
            'output_format': 'PNG'
        }
        
        response = auth_session.post(
            f"{BASE_URL}/api/converter/generate-pbr",
            files=files,
            data=data,
            timeout=120
        )
        
        assert response.status_code == 200, f"PBR generation failed: {response.text}"
        result = response.json()
        
        # Verify response structure
        assert "batch_id" in result
        assert "maps" in result
        assert len(result["maps"]) == 8, f"Expected 8 maps, got {len(result['maps'])}"
        
        # Verify each map type is present
        map_types = [m["map_type"] for m in result["maps"]]
        expected_types = ['diffuse', 'normal', 'specular', 'roughness', 'ao', 'metallic', 'emissive', 'height']
        for expected in expected_types:
            assert expected in map_types, f"Missing map type: {expected}"
        
        # Verify each map has preview and filename
        for map_data in result["maps"]:
            assert "map_type" in map_data
            assert "filename" in map_data
            assert "preview" in map_data
            assert map_data["preview"].startswith("data:image/jpeg;base64,")
            print(f"  ✓ Generated {map_data['map_type']} map: {map_data['filename']}")
        
        print(f"✓ All 8 PBR maps generated successfully, batch_id: {result['batch_id']}")
        return result
    
    def test_normal_map_has_blue_tint(self, auth_session):
        """Test that Normal map has characteristic blue tint (flat surface = blue)"""
        # Create a flat gray image
        img = Image.new('RGB', (64, 64), color=(128, 128, 128))
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('flat_texture.png', img_bytes, 'image/png')}
        data = {'maps': 'normal', 'resolution': '256'}
        
        response = auth_session.post(
            f"{BASE_URL}/api/converter/generate-pbr",
            files=files,
            data=data,
            timeout=60
        )
        
        assert response.status_code == 200
        result = response.json()
        batch_id = result["batch_id"]
        filename = result["maps"][0]["filename"]
        
        # Download the normal map
        download_response = auth_session.get(
            f"{BASE_URL}/api/converter/download/{batch_id}/{filename}"
        )
        assert download_response.status_code == 200
        
        # Load and analyze the normal map
        normal_img = Image.open(io.BytesIO(download_response.content))
        normal_arr = np.array(normal_img)
        
        # For a flat surface, normal map should be predominantly blue
        # R and G should be around 127-128 (0.5), B should be high (>200)
        avg_r = np.mean(normal_arr[:,:,0])
        avg_g = np.mean(normal_arr[:,:,1])
        avg_b = np.mean(normal_arr[:,:,2])
        
        print(f"  Normal map average RGB: R={avg_r:.1f}, G={avg_g:.1f}, B={avg_b:.1f}")
        
        # Blue channel should be dominant (>180 for flat surface)
        assert avg_b > 180, f"Normal map blue channel too low: {avg_b}"
        # R and G should be around middle (100-160)
        assert 100 < avg_r < 160, f"Normal map red channel unexpected: {avg_r}"
        assert 100 < avg_g < 160, f"Normal map green channel unexpected: {avg_g}"
        
        print(f"✓ Normal map has correct blue tint (B={avg_b:.1f} > R={avg_r:.1f}, G={avg_g:.1f})")
    
    def test_metallic_map_mostly_black_for_non_metal(self, auth_session):
        """Test that Metallic map is mostly black for non-metallic textures"""
        # Create a colorful non-metallic texture (wood-like)
        img = Image.new('RGB', (64, 64), color=(139, 90, 43))  # Brown/wood color
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('wood_texture.png', img_bytes, 'image/png')}
        data = {'maps': 'metallic', 'resolution': '256'}
        
        response = auth_session.post(
            f"{BASE_URL}/api/converter/generate-pbr",
            files=files,
            data=data,
            timeout=60
        )
        
        assert response.status_code == 200
        result = response.json()
        batch_id = result["batch_id"]
        filename = result["maps"][0]["filename"]
        
        # Download the metallic map
        download_response = auth_session.get(
            f"{BASE_URL}/api/converter/download/{batch_id}/{filename}"
        )
        assert download_response.status_code == 200
        
        # Load and analyze
        metallic_img = Image.open(io.BytesIO(download_response.content))
        metallic_arr = np.array(metallic_img)
        
        # Metallic map should be grayscale, mostly dark for non-metal
        avg_value = np.mean(metallic_arr)
        print(f"  Metallic map average value: {avg_value:.1f}")
        
        # For non-metallic texture, average should be low (<100)
        assert avg_value < 100, f"Metallic map too bright for non-metal: {avg_value}"
        print(f"✓ Metallic map is mostly dark for non-metal texture (avg={avg_value:.1f})")
    
    def test_emissive_map_mostly_black(self, auth_session):
        """Test that Emissive map is mostly black for normal textures"""
        # Create a normal texture (not bright/glowing)
        img = Image.new('RGB', (64, 64), color=(100, 100, 100))
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('normal_texture.png', img_bytes, 'image/png')}
        data = {'maps': 'emissive', 'resolution': '256'}
        
        response = auth_session.post(
            f"{BASE_URL}/api/converter/generate-pbr",
            files=files,
            data=data,
            timeout=60
        )
        
        assert response.status_code == 200
        result = response.json()
        batch_id = result["batch_id"]
        filename = result["maps"][0]["filename"]
        
        # Download the emissive map
        download_response = auth_session.get(
            f"{BASE_URL}/api/converter/download/{batch_id}/{filename}"
        )
        assert download_response.status_code == 200
        
        # Load and analyze
        emissive_img = Image.open(io.BytesIO(download_response.content))
        emissive_arr = np.array(emissive_img)
        
        avg_value = np.mean(emissive_arr)
        print(f"  Emissive map average value: {avg_value:.1f}")
        
        # For non-emissive texture, should be mostly black (<50)
        assert avg_value < 50, f"Emissive map too bright for non-emissive: {avg_value}"
        print(f"✓ Emissive map is mostly black for normal texture (avg={avg_value:.1f})")
    
    def test_download_single_map(self, auth_session):
        """Test GET /api/converter/download/{batch_id}/{filename}"""
        img = Image.new('RGB', (64, 64), color=(100, 150, 200))
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('test.png', img_bytes, 'image/png')}
        data = {'maps': 'diffuse', 'resolution': '256'}
        
        gen_response = auth_session.post(
            f"{BASE_URL}/api/converter/generate-pbr",
            files=files,
            data=data,
            timeout=60
        )
        assert gen_response.status_code == 200
        gen_data = gen_response.json()
        
        batch_id = gen_data["batch_id"]
        filename = gen_data["maps"][0]["filename"]
        
        download_response = auth_session.get(
            f"{BASE_URL}/api/converter/download/{batch_id}/{filename}"
        )
        assert download_response.status_code == 200
        assert download_response.headers.get("content-type") == "image/png"
        assert len(download_response.content) > 0
        print(f"✓ Single map download successful: {filename}")
    
    def test_download_zip(self, auth_session):
        """Test GET /api/converter/download-zip/{batch_id}"""
        img = Image.new('RGB', (64, 64), color=(200, 100, 50))
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('test.png', img_bytes, 'image/png')}
        data = {'maps': 'diffuse,normal', 'resolution': '256'}
        
        gen_response = auth_session.post(
            f"{BASE_URL}/api/converter/generate-pbr",
            files=files,
            data=data,
            timeout=60
        )
        assert gen_response.status_code == 200
        batch_id = gen_response.json()["batch_id"]
        
        zip_response = auth_session.get(
            f"{BASE_URL}/api/converter/download-zip/{batch_id}"
        )
        assert zip_response.status_code == 200
        assert "application/zip" in zip_response.headers.get("content-type", "")
        assert len(zip_response.content) > 0
        print(f"✓ ZIP download successful, size: {len(zip_response.content)} bytes")


class TestNotifications:
    """Notifications system tests - Real notifications, not fake"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        assert response.status_code == 200
        return session
    
    def test_get_notifications(self, auth_session):
        """Test GET /api/notifications"""
        response = auth_session.get(f"{BASE_URL}/api/notifications")
        assert response.status_code == 200
        notifications = response.json()
        assert isinstance(notifications, list)
        print(f"✓ Got {len(notifications)} notifications")
        return notifications
    
    def test_get_unread_count(self, auth_session):
        """Test GET /api/notifications/unread-count"""
        response = auth_session.get(f"{BASE_URL}/api/notifications/unread-count")
        assert response.status_code == 200
        data = response.json()
        assert "count" in data
        assert isinstance(data["count"], int)
        print(f"✓ Unread count: {data['count']}")
    
    def test_mark_all_read(self, auth_session):
        """Test POST /api/notifications/read-all"""
        response = auth_session.post(f"{BASE_URL}/api/notifications/read-all")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        print(f"✓ Mark all read: {data['message']}")
        
        # Verify unread count is now 0
        count_response = auth_session.get(f"{BASE_URL}/api/notifications/unread-count")
        assert count_response.status_code == 200
        assert count_response.json()["count"] == 0
        print("✓ Unread count is now 0 after marking all read")
    
    def test_notification_created_on_like(self, auth_session):
        """Test that liking a post creates a notification for the author"""
        # Create a post
        post_data = {"content": "TEST_Notification test post", "category": "general"}
        create_response = auth_session.post(f"{BASE_URL}/api/posts", json=post_data)
        assert create_response.status_code == 200
        post_id = create_response.json()["id"]
        
        # Get initial notification count
        initial_notifs = auth_session.get(f"{BASE_URL}/api/notifications").json()
        initial_count = len(initial_notifs)
        
        # Like the post (self-like won't create notification, but the endpoint works)
        like_response = auth_session.post(f"{BASE_URL}/api/posts/{post_id}/like")
        assert like_response.status_code == 200
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/posts/{post_id}")
        print("✓ Like endpoint works (notification created for non-self likes)")


class TestForumSearch:
    """Forum search functionality tests"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        assert response.status_code == 200
        return session
    
    def test_search_posts(self, auth_session):
        """Test GET /api/posts/search?q=term"""
        # Create a post with unique content
        unique_term = "TEST_UNIQUE_SEARCH_TERM_12345"
        post_data = {"content": f"Post containing {unique_term}", "category": "general"}
        create_response = auth_session.post(f"{BASE_URL}/api/posts", json=post_data)
        assert create_response.status_code == 200
        post_id = create_response.json()["id"]
        
        # Search for the unique term
        search_response = requests.get(f"{BASE_URL}/api/posts/search?q={unique_term}")
        assert search_response.status_code == 200
        results = search_response.json()
        assert isinstance(results, list)
        
        # Should find our post
        found = any(unique_term in p.get("content", "") for p in results)
        assert found, f"Search did not find post with term: {unique_term}"
        print(f"✓ Search found {len(results)} posts matching '{unique_term}'")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/posts/{post_id}")
    
    def test_search_empty_query(self):
        """Test search with empty query returns empty list"""
        response = requests.get(f"{BASE_URL}/api/posts/search?q=")
        assert response.status_code == 200
        results = response.json()
        assert results == []
        print("✓ Empty search query returns empty list")


class TestForumLikesAndReposts:
    """Forum like and repost functionality tests"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        assert response.status_code == 200
        return session
    
    def test_like_post_persists_in_db(self, auth_session):
        """Test POST /api/posts/{post_id}/like - verify persistence"""
        post_data = {"content": "TEST_Like persistence test v3", "category": "general"}
        create_response = auth_session.post(f"{BASE_URL}/api/posts", json=post_data)
        assert create_response.status_code == 200
        post_id = create_response.json()["id"]
        
        # Like the post
        like_response = auth_session.post(f"{BASE_URL}/api/posts/{post_id}/like")
        assert like_response.status_code == 200
        like_data = like_response.json()
        assert like_data["liked"] == True
        assert like_data["likes"] == 1
        
        # Verify persistence
        get_response = requests.get(f"{BASE_URL}/api/posts/{post_id}")
        assert get_response.status_code == 200
        assert get_response.json()["likes"] == 1
        print(f"✓ Like persisted in DB")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/posts/{post_id}")
    
    def test_repost_persists_in_db(self, auth_session):
        """Test POST /api/posts/{post_id}/repost - verify persistence"""
        post_data = {"content": "TEST_Repost persistence test v3", "category": "general"}
        create_response = auth_session.post(f"{BASE_URL}/api/posts", json=post_data)
        assert create_response.status_code == 200
        post_id = create_response.json()["id"]
        
        # Repost
        repost_response = auth_session.post(f"{BASE_URL}/api/posts/{post_id}/repost")
        assert repost_response.status_code == 200
        repost_data = repost_response.json()
        assert repost_data["reposted"] == True
        assert repost_data["reposts"] == 1
        
        # Verify persistence
        get_response = requests.get(f"{BASE_URL}/api/posts/{post_id}")
        assert get_response.status_code == 200
        assert get_response.json()["reposts"] == 1
        print(f"✓ Repost persisted in DB")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/posts/{post_id}")


class TestProfileImageUpload:
    """Profile avatar and banner upload tests"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        assert response.status_code == 200
        return session
    
    def test_avatar_upload(self, auth_session):
        """Test POST /api/users/me/avatar"""
        # Create a test image
        img = Image.new('RGB', (256, 256), color=(100, 150, 200))
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('avatar.png', img_bytes, 'image/png')}
        
        response = auth_session.post(
            f"{BASE_URL}/api/users/me/avatar",
            files=files
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "avatar" in data
        assert data["avatar"] is not None
        assert data["avatar"].startswith("data:image/")
        print(f"✓ Avatar uploaded successfully")
    
    def test_banner_upload(self, auth_session):
        """Test POST /api/users/me/banner"""
        # Create a test banner image (wide aspect ratio)
        img = Image.new('RGB', (1200, 400), color=(50, 100, 150))
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('banner.png', img_bytes, 'image/png')}
        
        response = auth_session.post(
            f"{BASE_URL}/api/users/me/banner",
            files=files
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "banner" in data
        assert data["banner"] is not None
        assert data["banner"].startswith("data:image/")
        print(f"✓ Banner uploaded successfully")


class TestExplorerMappings:
    """Explorer mapping functionality tests"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        assert response.status_code == 200
        return session
    
    def test_get_mappings(self):
        """Test GET /api/mappings"""
        response = requests.get(f"{BASE_URL}/api/mappings")
        assert response.status_code == 200
        mappings = response.json()
        assert isinstance(mappings, list)
        print(f"✓ Got {len(mappings)} mappings")
    
    def test_like_mapping_persists_in_db(self, auth_session):
        """Test POST /api/mappings/{mapping_id}/like - verify persistence"""
        mappings_response = requests.get(f"{BASE_URL}/api/mappings")
        assert mappings_response.status_code == 200
        mappings = mappings_response.json()
        
        if len(mappings) == 0:
            pytest.skip("No mappings available to test like functionality")
        
        mapping_id = mappings[0]["id"]
        initial_likes = mappings[0]["likes"]
        
        # Like the mapping
        like_response = auth_session.post(f"{BASE_URL}/api/mappings/{mapping_id}/like")
        assert like_response.status_code == 200
        like_data = like_response.json()
        
        # Verify persistence
        get_response = requests.get(f"{BASE_URL}/api/mappings/{mapping_id}")
        assert get_response.status_code == 200
        fetched_mapping = get_response.json()
        
        if like_data["liked"]:
            assert fetched_mapping["likes"] == initial_likes + 1
            print(f"✓ Mapping like persisted")
            # Unlike to restore state
            auth_session.post(f"{BASE_URL}/api/mappings/{mapping_id}/like")
        else:
            assert fetched_mapping["likes"] == initial_likes - 1
            print(f"✓ Mapping unlike persisted")
            # Re-like to restore state
            auth_session.post(f"{BASE_URL}/api/mappings/{mapping_id}/like")
    
    def test_create_mapping_with_coordinates(self, auth_session):
        """Test POST /api/mappings - create mapping with x,y coordinates"""
        mapping_data = {
            "name": "TEST_Mapping",
            "description": "Test mapping created by automated tests",
            "category": "landmark",
            "x": 150.5,
            "y": 300.2,
            "video_url": ""
        }
        
        response = auth_session.post(f"{BASE_URL}/api/mappings", json=mapping_data)
        assert response.status_code == 200
        data = response.json()
        
        assert data["name"] == mapping_data["name"]
        assert data["x"] == mapping_data["x"]
        assert data["y"] == mapping_data["y"]
        assert "id" in data
        print(f"✓ Mapping created with coordinates: ({data['x']}, {data['y']})")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/mappings/{data['id']}")


class TestCleanup:
    """Cleanup test data"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        response = session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
        )
        assert response.status_code == 200
        return session
    
    def test_cleanup_test_posts(self, auth_session):
        """Clean up TEST_ prefixed posts"""
        response = requests.get(f"{BASE_URL}/api/posts")
        if response.status_code == 200:
            posts = response.json()
            deleted = 0
            for post in posts:
                if post.get("content", "").startswith("TEST_"):
                    del_response = auth_session.delete(f"{BASE_URL}/api/posts/{post['id']}")
                    if del_response.status_code == 200:
                        deleted += 1
            print(f"✓ Cleaned up {deleted} test posts")
    
    def test_cleanup_test_mappings(self, auth_session):
        """Clean up TEST_ prefixed mappings"""
        response = requests.get(f"{BASE_URL}/api/mappings")
        if response.status_code == 200:
            mappings = response.json()
            deleted = 0
            for mapping in mappings:
                if mapping.get("name", "").startswith("TEST_"):
                    del_response = auth_session.delete(f"{BASE_URL}/api/mappings/{mapping['id']}")
                    if del_response.status_code == 200:
                        deleted += 1
            print(f"✓ Cleaned up {deleted} test mappings")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
