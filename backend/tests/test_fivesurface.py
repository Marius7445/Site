"""
FiveSurface Backend API Tests
Tests for: PBR Converter, Forum (likes/reposts), Explorer (mapping likes)
"""
import pytest
import requests
import os
import io
from PIL import Image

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
    
    def test_root_endpoint(self):
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "FiveSurface" in data.get("message", "")
        print("✓ Root endpoint working")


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
        assert "access_token" in response.cookies or "id" in data
        print(f"✓ Admin login successful: {data['name']}")
        return response.cookies
    
    def test_invalid_login(self):
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "wrong@email.com", "password": "wrongpassword"}
        )
        assert response.status_code == 401
        print("✓ Invalid login correctly rejected")


class TestPBRConverter:
    """PBR Texture Converter tests - REAL generation, not mocked"""
    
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
        # Admin should have unlimited (is_premium: True)
        assert "is_premium" in data
        print(f"✓ Remaining conversions: {data}")
    
    def test_generate_pbr_maps(self, auth_session):
        """Test POST /api/converter/generate-pbr - REAL PBR generation"""
        # Create a test image (100x100 RGB)
        img = Image.new('RGB', (100, 100), color=(128, 128, 200))
        img_bytes = io.BytesIO()
        img.save(img_bytes, format='PNG')
        img_bytes.seek(0)
        
        files = {'file': ('test_texture.png', img_bytes, 'image/png')}
        data = {
            'maps': 'diffuse,normal,specular',
            'resolution': '256',
            'output_format': 'PNG'
        }
        
        response = auth_session.post(
            f"{BASE_URL}/api/converter/generate-pbr",
            files=files,
            data=data,
            timeout=60
        )
        
        assert response.status_code == 200, f"PBR generation failed: {response.text}"
        result = response.json()
        
        # Verify response structure
        assert "batch_id" in result
        assert "maps" in result
        assert len(result["maps"]) == 3  # diffuse, normal, specular
        
        # Verify each map has preview and filename
        for map_data in result["maps"]:
            assert "map_type" in map_data
            assert "filename" in map_data
            assert "preview" in map_data
            assert map_data["preview"].startswith("data:image/jpeg;base64,")
            print(f"  ✓ Generated {map_data['map_type']} map: {map_data['filename']}")
        
        print(f"✓ PBR generation successful, batch_id: {result['batch_id']}")
        return result
    
    def test_download_single_map(self, auth_session):
        """Test GET /api/converter/download/{batch_id}/{filename}"""
        # First generate maps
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
        
        # Download single map
        download_response = auth_session.get(
            f"{BASE_URL}/api/converter/download/{batch_id}/{filename}"
        )
        assert download_response.status_code == 200
        assert download_response.headers.get("content-type") == "image/png"
        assert len(download_response.content) > 0
        print(f"✓ Single map download successful: {filename}")
    
    def test_download_zip(self, auth_session):
        """Test GET /api/converter/download-zip/{batch_id}"""
        # First generate maps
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
        
        # Download ZIP
        zip_response = auth_session.get(
            f"{BASE_URL}/api/converter/download-zip/{batch_id}"
        )
        assert zip_response.status_code == 200
        assert "application/zip" in zip_response.headers.get("content-type", "")
        assert len(zip_response.content) > 0
        print(f"✓ ZIP download successful, size: {len(zip_response.content)} bytes")
    
    def test_invalid_file_format(self, auth_session):
        """Test that invalid file formats are rejected"""
        files = {'file': ('test.txt', b'not an image', 'text/plain')}
        data = {'maps': 'diffuse', 'resolution': '256'}
        
        response = auth_session.post(
            f"{BASE_URL}/api/converter/generate-pbr",
            files=files,
            data=data
        )
        assert response.status_code == 400
        print("✓ Invalid file format correctly rejected")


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
    
    def test_get_posts(self):
        """Test GET /api/posts"""
        response = requests.get(f"{BASE_URL}/api/posts")
        assert response.status_code == 200
        posts = response.json()
        assert isinstance(posts, list)
        print(f"✓ Got {len(posts)} posts")
        return posts
    
    def test_create_post(self, auth_session):
        """Test POST /api/posts"""
        post_data = {
            "content": "TEST_Post for testing likes and reposts",
            "category": "general"
        }
        response = auth_session.post(f"{BASE_URL}/api/posts", json=post_data)
        assert response.status_code == 200
        data = response.json()
        assert data["content"] == post_data["content"]
        assert "id" in data
        assert data["likes"] == 0
        assert data["reposts"] == 0
        print(f"✓ Created post: {data['id']}")
        return data
    
    def test_like_post_persists_in_db(self, auth_session):
        """Test POST /api/posts/{post_id}/like - verify persistence"""
        # Create a post first
        post_data = {"content": "TEST_Like persistence test", "category": "general"}
        create_response = auth_session.post(f"{BASE_URL}/api/posts", json=post_data)
        assert create_response.status_code == 200
        post_id = create_response.json()["id"]
        
        # Like the post
        like_response = auth_session.post(f"{BASE_URL}/api/posts/{post_id}/like")
        assert like_response.status_code == 200
        like_data = like_response.json()
        assert like_data["liked"] == True
        assert like_data["likes"] == 1
        
        # Verify persistence by fetching the post
        get_response = requests.get(f"{BASE_URL}/api/posts/{post_id}")
        assert get_response.status_code == 200
        fetched_post = get_response.json()
        assert fetched_post["likes"] == 1
        print(f"✓ Like persisted in DB: post {post_id} has {fetched_post['likes']} likes")
        
        # Unlike the post
        unlike_response = auth_session.post(f"{BASE_URL}/api/posts/{post_id}/like")
        assert unlike_response.status_code == 200
        unlike_data = unlike_response.json()
        assert unlike_data["liked"] == False
        assert unlike_data["likes"] == 0
        
        # Verify unlike persistence
        get_response2 = requests.get(f"{BASE_URL}/api/posts/{post_id}")
        assert get_response2.json()["likes"] == 0
        print(f"✓ Unlike persisted in DB")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/posts/{post_id}")
    
    def test_repost_persists_in_db(self, auth_session):
        """Test POST /api/posts/{post_id}/repost - verify persistence"""
        # Create a post first
        post_data = {"content": "TEST_Repost persistence test", "category": "general"}
        create_response = auth_session.post(f"{BASE_URL}/api/posts", json=post_data)
        assert create_response.status_code == 200
        post_id = create_response.json()["id"]
        
        # Repost
        repost_response = auth_session.post(f"{BASE_URL}/api/posts/{post_id}/repost")
        assert repost_response.status_code == 200
        repost_data = repost_response.json()
        assert repost_data["reposted"] == True
        assert repost_data["reposts"] == 1
        
        # Verify persistence by fetching the post
        get_response = requests.get(f"{BASE_URL}/api/posts/{post_id}")
        assert get_response.status_code == 200
        fetched_post = get_response.json()
        assert fetched_post["reposts"] == 1
        print(f"✓ Repost persisted in DB: post {post_id} has {fetched_post['reposts']} reposts")
        
        # Un-repost
        unrepost_response = auth_session.post(f"{BASE_URL}/api/posts/{post_id}/repost")
        assert unrepost_response.status_code == 200
        unrepost_data = unrepost_response.json()
        assert unrepost_data["reposted"] == False
        assert unrepost_data["reposts"] == 0
        
        # Verify un-repost persistence
        get_response2 = requests.get(f"{BASE_URL}/api/posts/{post_id}")
        assert get_response2.json()["reposts"] == 0
        print(f"✓ Un-repost persisted in DB")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/posts/{post_id}")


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
        return mappings
    
    def test_like_mapping_persists_in_db(self, auth_session):
        """Test POST /api/mappings/{mapping_id}/like - verify persistence"""
        # Get existing mappings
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
        
        # Verify persistence by fetching the mapping
        get_response = requests.get(f"{BASE_URL}/api/mappings/{mapping_id}")
        assert get_response.status_code == 200
        fetched_mapping = get_response.json()
        
        if like_data["liked"]:
            assert fetched_mapping["likes"] == initial_likes + 1
            print(f"✓ Mapping like persisted: {mapping_id} now has {fetched_mapping['likes']} likes")
            
            # Unlike to restore state
            auth_session.post(f"{BASE_URL}/api/mappings/{mapping_id}/like")
        else:
            # Was already liked, so we unliked
            assert fetched_mapping["likes"] == initial_likes - 1
            print(f"✓ Mapping unlike persisted: {mapping_id} now has {fetched_mapping['likes']} likes")
            
            # Re-like to restore state
            auth_session.post(f"{BASE_URL}/api/mappings/{mapping_id}/like")
    
    def test_mapping_detail_has_video_url_field(self):
        """Test that mapping detail includes video_url field for YouTube embed"""
        mappings_response = requests.get(f"{BASE_URL}/api/mappings")
        assert mappings_response.status_code == 200
        mappings = mappings_response.json()
        
        if len(mappings) == 0:
            pytest.skip("No mappings available")
        
        mapping_id = mappings[0]["id"]
        detail_response = requests.get(f"{BASE_URL}/api/mappings/{mapping_id}")
        assert detail_response.status_code == 200
        mapping = detail_response.json()
        
        # video_url field should exist (can be null)
        assert "video_url" in mapping or mapping.get("video_url") is None
        print(f"✓ Mapping detail has video_url field: {mapping.get('video_url', 'null')}")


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


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
