from django.db import models
class EmailNotification(models.Model):
    event=models.CharField(max_length=80); recipient=models.EmailField()
    subject=models.CharField(max_length=200); body=models.TextField()
    status=models.CharField(max_length=20,default="PENDING")
    attempts=models.PositiveSmallIntegerField(default=0)
    last_error=models.TextField(blank=True)
    created_at=models.DateTimeField(auto_now_add=True); sent_at=models.DateTimeField(null=True,blank=True)
