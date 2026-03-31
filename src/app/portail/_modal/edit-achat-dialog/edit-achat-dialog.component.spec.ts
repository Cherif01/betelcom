import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditAchatDialogComponent } from './edit-achat-dialog.component';

describe('EditAchatDialogComponent', () => {
  let component: EditAchatDialogComponent;
  let fixture: ComponentFixture<EditAchatDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditAchatDialogComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EditAchatDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
